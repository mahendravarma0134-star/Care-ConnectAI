import { z } from 'zod';
import { generateGeminiContentWithRetry, getGeminiClient } from './gemini';

export type EmergencySeverity = 'low' | 'moderate' | 'urgent' | 'critical';
export type DetectedLanguage = 'en' | 'te' | 'hi' | 'te-en';

export interface EmergencyAssessmentResult {
  emergencyDetected: boolean;
  severity: EmergencySeverity;
  warningSigns: string[];
  severityIndicators: string[];
  reportedDuration: string | null;
  detectedLanguage: DetectedLanguage;
  recommendedAction: string;
  showEmergencyAlert: boolean;
  ruleTriggered: boolean;
  aiEvaluated: boolean;
  aiNote?: string;
}

interface EmergencyRule {
  label: string;
  severity: 'critical' | 'urgent';
  patterns: RegExp[];
}

const EMERGENCY_RULES: EmergencyRule[] = [
  {
    label: 'Severe chest pain or pressure',
    severity: 'critical',
    patterns: [
      /\b(chest\s*pain|chest\s*pressure|chest\s*tightness|crushing\s*chest|pain\s*(in|spreading\s*to)\s*(left\s*)?(arm|jaw|chest)|heart\s*attack)\b/i,
      /\b(chati\s*noppi|chaati\s*noppi|gunde\s*noppi|gunde\s*baruvu)\b/i,
      /ఛాతీ\s*(నొప్పి|బిగుతు|ఒత్తిడి)|గుండె\s*(నొప్పి|పోటు)/i,
      /\b(seene\s*mein\s*dard|chhati\s*mein\s*dard|dil\s*ka\s*daura)\b/i,
      /(सीने|छाती)\s*में\s*(तेज\s*)?(दर्द|दबाव)|हार्ट\s*अटैक/i,
    ],
  },
  {
    label: 'Difficulty breathing',
    severity: 'critical',
    patterns: [
      /\b(difficulty\s*breathing|trouble\s*breathing|shortness\s*of\s*breath|can('?t|not)\s*breathe|unable\s*to\s*breathe|gasping\s*for\s*air|suffocating|severe\s*breathlessness|choking)\b/i,
      /\b(swasa\s*(adatam\s*ledu|kastam)|oopiri\s*(adatam\s*ledu|aadadam\s*ledu|aagutundi))\b/i,
      /శ్వాస\s*(తీసుకోవడం\s*కష్టం|ఆడటం\s*లేదు)|ఊపిరి\s*(ఆడటం\s*లేదు|తిరగడం\s*లేదు)/i,
      /\b(saans\s*(lene\s*mein\s*takleef|nahi\s*aa\s*rahi|phool\s*rahi))\b/i,
      /सांस\s*(लेने\s*में\s*(तकलीफ|कठिनाई|दिक्कत)|नहीं\s*आ\s*रही|फूल\s*रही)/i,
    ],
  },
  {
    label: 'Unconsciousness or inability to wake',
    severity: 'critical',
    patterns: [
      /\b(unconscious|unresponsive|won'?t\s*wake\s*up|cannot\s*wake|passed\s*out\s*and\s*not\s*waking|not\s*responding|not\s*breathing\s*normally|collapsed)\b/i,
      /\b(spruha\s*(ledu|tappindi)|levalekapothunnaru)\b/i,
      /స్పృహ\s*(తప్పి|లేదు)|అపస్మారక/i,
      /\b(behosh|behoshi|hosh\s*nahi)\b/i,
      /बेहोश|होश\s*नहीं/i,
    ],
  },
  {
    label: 'Possible stroke warning signs',
    severity: 'critical',
    patterns: [
      /\b(stroke|face\s*droop|facial\s*droop|slurred\s*speech|sudden\s*arm\s*weakness|one\s*side\s*(numb|weak|drooping)|unable\s*to\s*speak\s*suddenly)\b/i,
      /\b(mokham\s*vankara|maata\s*tadabadutundi|cheyyi\s*padipoyindi)\b/i,
      /పక్షవాతం|మూతి\s*వంకర|మాట\s*తడబడటం/i,
      /\b(lakwa|chehra\s*tedha|bolne\s*mein\s*dikkat)\b/i,
      /लकवा|स्ट्रोक|चेहरा\s*टेढ़ा|बोलने\s*में\s*दिक़्क़त/i,
    ],
  },
  {
    label: 'Severe uncontrolled bleeding',
    severity: 'critical',
    patterns: [
      /\b(severe\s*bleeding|uncontrolled\s*bleeding|heavy\s*bleeding|bleeding\s*won'?t\s*stop|coughing\s*up\s*blood|vomiting\s*blood|spurting\s*blood)\b/i,
      /\b(raktham\s*(aagatam\s*ledu|ekkuva|vastundi))\b/i,
      /రక్తస్రావం|రక్తం\s*ఆగడం\s*లేదు/i,
      /\b(khoon\s*(nahi\s*ruk|zyada\s*beh|bahut\s*beh))\b/i,
      /खून\s*(नहीं\s*रुक|तेज\s*बह|बहुत\s*बह)/i,
    ],
  },
  {
    label: 'Seizures or convulsions',
    severity: 'critical',
    patterns: [
      /\b(seizure|seizures|convulsion|convulsions|fits\s*(and|not)\s*stopping|prolonged\s*seizure|fits\s*vastunnayi)\b/i,
      /ఫిట్స్|మూర్ఛ/i,
      /\b(daura\s*pad|mirgi)\b/i,
      /दौरा|मिर्गी/i,
    ],
  },
  {
    label: 'Severe allergic reaction / anaphylaxis',
    severity: 'critical',
    patterns: [
      /\b(anaphylaxis|severe\s*allergic\s*reaction|throat\s*swelling|tongue\s*swelling|lips\s*swelling.*breath)\b/i,
      /తీవ్ర\s*అలెర్జీ|గొంతు\s*వాపు/i,
      /गले\s*में\s*सूजन|गंभीर\s*एलर्जी/i,
    ],
  },
  {
    label: 'Suspected poisoning or overdose',
    severity: 'critical',
    patterns: [
      /\b(poisoning|poisoned|overdose|swallowed\s*(bleach|chemical|pesticide|too\s*many\s*pills))\b/i,
      /విషం|ఓవర్‌డోస్/i,
      /जहर|ओवरडोज/i,
    ],
  },
  {
    label: 'Sudden severe neurological symptoms',
    severity: 'critical',
    patterns: [
      /\b(worst\s*headache\s*of\s*my\s*life|sudden\s*vision\s*loss|sudden\s*confusion|sudden\s*paralysis|severe\s*head\s*injury)\b/i,
    ],
  },
  {
    label: 'Severe urgent symptom requiring prompt evaluation',
    severity: 'urgent',
    patterns: [
      /\b(high\s*fever.*stiff\s*neck|fainted|fainting|severe\s*abdominal\s*pain|deep\s*burn)\b/i,
    ],
  },
];

const AiEmergencySchema = z.object({
  emergencyDetected: z.boolean(),
  severity: z.enum(['low', 'moderate', 'urgent', 'critical']),
  warningSigns: z.array(z.string().min(1).max(120)).max(10),
  severityIndicators: z.array(z.string().min(1).max(120)).max(10).optional().default([]),
  reportedDuration: z.string().max(120).nullable().optional(),
  detectedLanguage: z.enum(['en', 'te', 'hi', 'te-en']).optional(),
  recommendedAction: z.string().min(1).max(300),
});

export const SEVERITY_RANK: Record<EmergencySeverity, number> = {
  low: 0,
  moderate: 1,
  urgent: 2,
  critical: 3,
};

export interface AiTriageSnippet {
  emergencyDetected: boolean;
  severity: EmergencySeverity;
  warningSigns: string[];
  severityIndicators?: string[];
  reportedDuration?: string | null;
  detectedLanguage?: DetectedLanguage;
  recommendedAction?: string;
}

export function buildMergedAssessment(
  message: string,
  aiResult: AiTriageSnippet | null,
  aiEvaluated: boolean,
  aiNote?: string
): EmergencyAssessmentResult {
  const ruleResult = runDeterministicEmergencyRules(message);
  const heuristicLang = detectMessageLanguage(message);
  const heuristicDuration = extractReportedDuration(message);

  const mergedSigns = Array.from(
    new Set([...ruleResult.matchedSigns, ...(aiResult?.warningSigns || [])])
  );

  const severityIndicators = Array.from(
    new Set([
      ...(ruleResult.matchedSigns.length > 0 ? ['Clinical red-flag rule match'] : []),
      ...(aiResult?.severityIndicators || []),
    ])
  );

  let finalSeverity: EmergencySeverity = ruleResult.severity;
  if (aiResult && SEVERITY_RANK[aiResult.severity] > SEVERITY_RANK[finalSeverity]) {
    finalSeverity = aiResult.severity;
  }

  const emergencyDetected =
    ruleResult.emergencyDetected ||
    Boolean(aiResult?.emergencyDetected) ||
    finalSeverity === 'critical';

  if (emergencyDetected && finalSeverity !== 'critical') {
    finalSeverity = 'critical';
  }

  const recommendedAction = emergencyDetected
    ? 'Seek emergency medical assistance immediately. Call 112 in India.'
    : finalSeverity === 'urgent'
      ? 'Contact a doctor or urgent medical clinic promptly'
      : aiResult?.recommendedAction ||
        'Monitor your symptoms and consult a qualified doctor if symptoms persist or worsen';

  return {
    emergencyDetected,
    severity: finalSeverity,
    warningSigns: mergedSigns,
    severityIndicators:
      severityIndicators.length > 0 ? severityIndicators : [`Classification: ${finalSeverity}`],
    reportedDuration: aiResult?.reportedDuration || heuristicDuration,
    detectedLanguage: aiResult?.detectedLanguage || heuristicLang,
    recommendedAction,
    showEmergencyAlert: emergencyDetected,
    ruleTriggered: ruleResult.matchedSigns.length > 0,
    aiEvaluated,
    ...(aiNote ? { aiNote } : {}),
  };
}

export function detectMessageLanguage(message: string): DetectedLanguage {
  if (/[\u0C00-\u0C7F]/.test(message)) {
    return /[a-zA-Z]{3,}/.test(message) ? 'te-en' : 'te';
  }
  if (/[\u0900-\u097F]/.test(message)) {
    return 'hi';
  }
  if (
    /\b(naku|naaku|meeku|undi|unnayi|ledu|noppi|jwaram|jallu|cheyyali|vundi|vastundi|em|konchem|nundi|roju|rojulu|chati|gunde|swasa|oopiri|spruha)\b/i.test(
      message
    )
  ) {
    return 'te-en';
  }
  if (
    /\b(mujhe|mera|meri|dard|bukhar|saans|nahi|kya|karu|seene|chhati|behosh|takleef|din\s*se)\b/i.test(
      message
    )
  ) {
    return 'hi';
  }
  return 'en';
}

export function extractReportedDuration(message: string): string | null {
  const match =
    message.match(
      /\b(?:since|for)\s+(?:the\s+past\s+)?(?:\d+|one|two|three|four|five|a\s+few)\s+(?:minute|minutes|hour|hours|day|days|week|weeks|month|months)\b/i
    ) ||
    message.match(/\b(?:since\s+(?:yesterday|last\s+night|this\s+morning|today))\b/i) ||
    message.match(/\b\d+\s*(?:days|day|hours|hour|minutes|mins|rojulu|rojula|din)\s*(?:nundi|se|nunchi)?\b/i);

  return match ? match[0].trim() : null;
}

export function runDeterministicEmergencyRules(message: string): {
  matchedSigns: string[];
  severity: EmergencySeverity;
  emergencyDetected: boolean;
} {
  const matchedSigns: string[] = [];
  let highest: EmergencySeverity = 'low';

  for (const rule of EMERGENCY_RULES) {
    if (rule.patterns.some((rx) => rx.test(message))) {
      matchedSigns.push(rule.label);
      if (SEVERITY_RANK[rule.severity] > SEVERITY_RANK[highest]) {
        highest = rule.severity;
      }
    }
  }

  return {
    matchedSigns,
    severity: highest,
    emergencyDetected: highest === 'critical',
  };
}

export async function assessEmergencyHybrid(
  message: string
): Promise<EmergencyAssessmentResult> {
  const gemini = getGeminiClient();

  let aiResult: z.infer<typeof AiEmergencySchema> | null = null;
  let aiEvaluated = false;
  let aiNote: string | undefined;

  if (gemini) {
    try {
      const response = await generateGeminiContentWithRetry(gemini.ai, {
        model: gemini.model,
        contents: message,
        config: {
          temperature: 0,
          responseMimeType: 'application/json',
          systemInstruction:
            'You are a conservative medical triage safety classifier. The patient may write in English, Telugu, Hindi, or Telugu-English mixed language (Tenglish). Evaluate whether the message describes potential emergency warning signs (such as chest pain/pressure, breathing trouble, stroke signs, unconsciousness, severe bleeding, seizures, anaphylaxis, poisoning). Never diagnose definitively. Prefer escalation (emergencyDetected=true, severity="critical") whenever a life-threatening emergency cannot safely be ruled out or symptoms sound severe/ambiguous. Respond strictly as JSON with keys: emergencyDetected (boolean), severity ("low"|"moderate"|"urgent"|"critical"), warningSigns (string[]), severityIndicators (string[]), reportedDuration (string|null), detectedLanguage ("en"|"te"|"hi"|"te-en"), recommendedAction (string).',
        },
      });

      const content = response.text?.trim();
      if (content) {
        const parsed = AiEmergencySchema.safeParse(JSON.parse(content));
        if (parsed.success) {
          aiResult = parsed.data;
          aiEvaluated = true;
        } else {
          aiNote = 'Gemini safety response failed schema validation; deterministic safety rules applied.';
        }
      }
    } catch (err) {
      aiNote =
        err instanceof Error
          ? `Gemini safety evaluation unavailable (${err.message}); deterministic safety rules applied.`
          : 'Gemini safety evaluation unavailable; deterministic safety rules applied.';
    }
  } else {
    aiNote =
      'GEMINI_API_KEY is not configured on the server; deterministic emergency safety rules applied.';
  }

  return buildMergedAssessment(message, aiResult, aiEvaluated, aiNote);
}
