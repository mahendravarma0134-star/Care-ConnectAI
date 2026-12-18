export const MAX_REPORT_FILE_BYTES = 10 * 1024 * 1024;

export const ALLOWED_REPORT_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
];

const ALLOWED_EXTENSION_TO_MIME = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

const STORAGE_PREFIX = 'swasthya_report_analysis_v1:';

export function formatFileSize(bytes) {
  const numeric = Number(bytes);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return 'Unknown size';
  }
  if (numeric < 1024) {
    return `${numeric} B`;
  }
  if (numeric < 1024 * 1024) {
    return `${(numeric / 1024).toFixed(1)} KB`;
  }
  return `${(numeric / (1024 * 1024)).toFixed(2)} MB`;
}

export function getFileFormatLabel(mimeType = '', fileName = '') {
  const lowerMime = String(mimeType || '').toLowerCase();
  const lowerName = String(fileName || '').toLowerCase();
  if (lowerMime.includes('pdf') || lowerName.endsWith('.pdf')) return 'PDF';
  if (lowerMime.includes('png') || lowerName.endsWith('.png')) return 'PNG';
  if (lowerMime.includes('jpeg') || lowerMime.includes('jpg') || lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) {
    return 'JPG';
  }
  if (lowerMime.includes('webp') || lowerName.endsWith('.webp')) return 'WEBP';
  return 'FILE';
}

export function formatReportDate(value) {
  if (!value) return 'Date not recorded';
  const raw = String(value).trim();
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T00:00:00`) : new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return raw;
  }
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function inferReportCategory(title = '', fileName = '', mimeType = '', text = '') {
  const combined = `${title} ${fileName} ${text.slice(0, 800)}`.toLowerCase();
  if (/cbc|complete blood|hemoglobin|platelet|wbc|rbc|hematocrit/.test(combined)) {
    return 'Complete Blood Count (CBC)';
  }
  if (/lipid|cholesterol|triglyceride|hdl|ldl|vldl/.test(combined)) {
    return 'Lipid & Cholesterol Panel';
  }
  if (/hba1c|glucose|diabetes|sugar|insulin|fasting|ppbs/.test(combined)) {
    return 'Glycemic / Diabetes Panel';
  }
  if (/thyroid|tsh|free t3|free t4|t3\b|t4\b/.test(combined)) {
    return 'Thyroid Function Panel';
  }
  if (/liver|lft|sgpt|sgot|alt\b|ast\b|bilirubin|renal|kidney|kft|creatinine|bun/.test(combined)) {
    return 'Organ & Metabolic Panel';
  }
  if (/x-ray|xray|mri|ct scan|ultrasound|radiology|echo|ecg|ekg|scan/.test(combined)) {
    return 'Imaging / Diagnostic Study';
  }
  if (/prescription|rx|discharge|summary|consultation|clinic/.test(combined)) {
    return 'Clinical Note / Discharge Summary';
  }
  if (/lab|pathology|panel|blood|serum|urine/.test(combined)) {
    return 'Laboratory Report';
  }
  if (String(mimeType || '').startsWith('image/')) {
    return 'Scanned Medical Document';
  }
  return 'Medical Report';
}

export function validateReportFile(file) {
  if (!file) {
    return { valid: false, error: 'Please select a PDF or image medical report file.' };
  }
  const lowerName = String(file.name || '').toLowerCase();
  const matchedExt = Object.keys(ALLOWED_EXTENSION_TO_MIME).find((ext) => lowerName.endsWith(ext));
  const resolvedMime = file.type || (matchedExt ? ALLOWED_EXTENSION_TO_MIME[matchedExt] : '');

  if (!ALLOWED_REPORT_MIME_TYPES.includes(resolvedMime)) {
    return {
      valid: false,
      error: 'Unsupported format. Upload a PDF, PNG, JPG/JPEG, or WEBP medical report.',
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'The selected file is empty.' };
  }
  if (file.size > MAX_REPORT_FILE_BYTES) {
    return {
      valid: false,
      error: `File exceeds the 10 MB limit (${formatFileSize(file.size)}).`,
    };
  }
  return { valid: true, mimeType: resolvedMime };
}

function unescapePdfLiteral(str) {
  return str
    .replace(/\\([\\()])/g, '$1')
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, ' ')
    .replace(/\\t/g, ' ')
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function collectPdfTextOperators(sourceText) {
  const chunks = [];
  const tjMatches = sourceText.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g);
  for (const match of tjMatches) {
    const cleaned = unescapePdfLiteral(match[1]).replace(/\s+/g, ' ').trim();
    if (cleaned) chunks.push(cleaned);
  }

  const tjArrayMatches = sourceText.matchAll(/\[([\s\S]{1,2500}?)\]\s*TJ/g);
  for (const match of tjArrayMatches) {
    const parts = [];
    const inner = match[1].matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g);
    for (const part of inner) {
      parts.push(unescapePdfLiteral(part[1]));
    }
    const joined = parts.join('').replace(/\s+/g, ' ').trim();
    if (joined) chunks.push(joined);
  }

  return chunks;
}

async function tryInflateStream(bytes) {
  if (typeof DecompressionStream === 'undefined') return '';
  try {
    const ds = new DecompressionStream('deflate');
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    const buffer = await new Response(stream).arrayBuffer();
    return new TextDecoder('latin1').decode(new Uint8Array(buffer));
  } catch {
    return '';
  }
}

export async function extractTextFromReportFile(file) {
  if (!file) {
    return { status: 'empty', text: '', message: 'No file selected.' };
  }

  const mime = String(file.type || '').toLowerCase();
  const isPdf = mime.includes('pdf') || String(file.name || '').toLowerCase().endsWith('.pdf');

  if (!isPdf) {
    return {
      status: 'image_no_ocr',
      text: '',
      message:
        'Image uploaded safely. Visual preview is active — paste key values or terminology from your report below to generate test charts and AI explanations.',
    };
  }

  try {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const rawLatin = new TextDecoder('latin1').decode(bytes);
    const collected = [...collectPdfTextOperators(rawLatin)];

    // Inspect up to 24 FlateDecode PDF content streams natively in browser
    const streamRegex = /stream\r?\n([\s\S]{1,260000}?)\r?\nendstream/g;
    let streamCount = 0;
    let match;
    while ((match = streamRegex.exec(rawLatin)) !== null && streamCount < 24) {
      streamCount += 1;
      const bodyStr = match[1];
      const streamBytes = new Uint8Array(bodyStr.length);
      for (let i = 0; i < bodyStr.length; i += 1) {
        streamBytes[i] = bodyStr.charCodeAt(i) & 0xff;
      }
      const inflated = await tryInflateStream(streamBytes);
      if (inflated) {
        const ops = collectPdfTextOperators(inflated);
        if (ops.length > 0) {
          collected.push(...ops);
        }
      }
    }

    const joined = collected
      .join('\n')
      .replace(/[^\x20-\x7E\n\r\t]/g, ' ')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, 12000);

    const alphaWords = joined.match(/[A-Za-z]{2,}/g) || [];
    if (joined.length >= 24 && alphaWords.length >= 4) {
      return {
        status: 'extracted',
        text: joined,
        message: 'Text content was extracted cleanly from your PDF for chart parsing and AI review.',
      };
    }

    return {
      status: 'scanned_or_empty',
      text: '',
      message:
        'This PDF appears to be a scanned image or uses custom font encoding. Your original file is stored securely; paste key lab rows or findings below to visualize results and generate an AI summary.',
    };
  } catch {
    return {
      status: 'scanned_or_empty',
      text: '',
      message:
        'Could not automatically read embedded text from this PDF. Your original file remains untouched — you can still view it and paste any findings below for AI explanation.',
    };
  }
}

export function extractPatientDetails(text = '') {
  const source = String(text || '');
  if (!source.trim()) return null;

  const findMatch = (regex) => {
    const m = source.match(regex);
    if (!m || !m[1]) return null;
    const val = m[1].replace(/\s+/g, ' ').trim();
    if (!val || val.length > 64) return null;
    return val;
  };

  const name = findMatch(/(?:Patient\s*Name|Name\s*of\s*Patient|Patient)\s*[:-]\s*([A-Za-z][A-Za-z .'-]{1,50})/i);
  const ageSex = findMatch(/(?:Age\s*\/\s*Sex|Age\s*\/\s*Gender|Age|Sex|Gender)\s*[:-]\s*([0-9]{1,3}\s*(?:yrs?|years?)?(?:\s*[/|,]\s*(?:Male|Female|M|F|Other))?|(?:Male|Female|Other))/i);
  const patientId = findMatch(/(?:Patient\s*ID|UHID|MRN|Lab\s*(?:No|ID)|Sample\s*ID)\s*[:-]\s*([A-Za-z0-9_/-]{2,32})/i);
  const clinician = findMatch(/(?:Referred\s*By|Ref\.?\s*By|Ordering\s*(?:Physician|Doctor)|Consultant)\s*[:-]\s*((?:Dr\.?\s*)?[A-Za-z][A-Za-z .'-]{1,50})/i);

  if (!name && !ageSex && !patientId && !clinician) {
    return null;
  }

  return { name, ageSex, patientId, clinician };
}

export function normalizeMetricKey(name = '') {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const NOISE_LABEL_REGEX = /^(page|date|time|phone|tel|fax|pin|zip|id|uhid|mrn|bill|invoice|receipt|reg|sample|order|specimen|dob|year|month|day|street|road|floor|ward|room|bed)$/i;

const UNIT_PATTERN =
  '(?:mg\\/dL|mg\\/dl|g\\/dL|g\\/dl|mmol\\/L|mmol\\/l|uIU\\/mL|mIU\\/L|IU\\/L|U\\/L|ng\\/mL|pg\\/mL|ug\\/dL|mcg\\/dL|K\\/uL|M\\/uL|cells\\/uL|10\\^?[369]\\/uL|mm\\/hr|fL|pg|%|bpm|mmHg|sec|s)';

export function extractLabMetrics(text = '') {
  const source = String(text || '');
  if (!source.trim()) return [];

  const lines = source
    .split(/\r?\n|;/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 6 && line.length <= 220);

  const byKey = new Map();

  for (const line of lines) {
    // Skip lines that look purely like dates, URLs, emails, addresses, or phone headers
    if (/(https?:\/\/|@|tel:|phone:|mobile:|collected on|reported on|printed on)/i.test(line)) {
      continue;
    }

    // Match: <Test Name> [: or whitespace] <NumericValue> [optional Unit] [optional Range / Tag]
    const metricRegex = new RegExp(
      `^([A-Za-z][A-Za-z0-9\\s()\\/,+.'\\-]{1,48}?)\\s*(?::|\\-|\\s{2,}|\\t|\\s)\\s*(-?\\d+(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})?(?:\\s*(.*))?$`
    );

    const match = line.match(metricRegex);
    if (!match) continue;

    const rawName = match[1].replace(/[:-]+$/, '').trim();
    const numericVal = Number.parseFloat(match[2]);
    const unit = (match[3] || '').trim();
    const remainder = (match[4] || '').trim();

    if (!rawName || rawName.length < 2 || !Number.isFinite(numericVal)) continue;
    if (NOISE_LABEL_REGEX.test(rawName)) continue;
    if (/^\d{4}$/.test(match[2]) && !unit) continue; // Ignore bare years like 2026
    if (!unit && !remainder) continue; // Require either unit or reference range/status context to avoid false numbers

    let refLow = null;
    let refHigh = null;
    let referenceRange = 'Not provided in report';

    // Explicit "low - high" or "low to high"
    const rangeMatch = remainder.match(/(\d+(?:\.\d+)?)\s*(?:-|to|–)\s*(\d+(?:\.\d+)?)/i);
    if (rangeMatch) {
      const low = Number.parseFloat(rangeMatch[1]);
      const high = Number.parseFloat(rangeMatch[2]);
      if (Number.isFinite(low) && Number.isFinite(high) && high > low) {
        refLow = low;
        refHigh = high;
        referenceRange = `${low} - ${high}${unit ? ` ${unit}` : ''}`;
      }
    } else {
      const upperMatch = remainder.match(/(?:<|<=|below|up to|less than)\s*(\d+(?:\.\d+)?)/i);
      const lowerMatch = remainder.match(/(?:>|>=|above|greater than)\s*(\d+(?:\.\d+)?)/i);
      if (upperMatch) {
        const high = Number.parseFloat(upperMatch[1]);
        if (Number.isFinite(high)) {
          refHigh = high;
          referenceRange = `< ${high}${unit ? ` ${unit}` : ''}`;
        }
      } else if (lowerMatch) {
        const low = Number.parseFloat(lowerMatch[1]);
        if (Number.isFinite(low)) {
          refLow = low;
          referenceRange = `> ${low}${unit ? ` ${unit}` : ''}`;
        }
      }
    }

    let status = 'Review';
    if (refLow !== null && numericVal < refLow) {
      status = 'Low';
    } else if (refHigh !== null && numericVal > refHigh) {
      status = 'High';
    } else if (refLow !== null || refHigh !== null) {
      status = 'Normal';
    } else if (/\b(high|elevated|critical high)\b/i.test(remainder)) {
      status = 'High';
    } else if (/\b(low|decreased)\b/i.test(remainder)) {
      status = 'Low';
    } else if (/\b(normal|within range|desirable)\b/i.test(remainder)) {
      status = 'Normal';
    }

    const key = normalizeMetricKey(rawName);
    if (!key) continue;

    const candidate = {
      key,
      name: rawName,
      value: numericVal,
      displayValue: match[2],
      unit: unit || '-',
      refLow,
      refHigh,
      referenceRange,
      status,
    };

    const existing = byKey.get(key);
    if (!existing || (existing.referenceRange === 'Not provided in report' && candidate.referenceRange !== 'Not provided in report')) {
      byKey.set(key, candidate);
    }
  }

  return Array.from(byKey.values()).slice(0, 24);
}

export function buildComparisonSeries(documents = [], reportDetailsMap = {}, activeDocId = null) {
  const ordered = [...documents].sort((a, b) => {
    const da = new Date(a.report_date || a.created_at || 0).getTime();
    const db = new Date(b.report_date || b.created_at || 0).getTime();
    return da - db;
  });

  const seriesByMetric = new Map();

  for (const doc of ordered) {
    const details = reportDetailsMap[doc.id];
    const metrics = details?.metrics || extractLabMetrics(details?.extractedText || '');
    for (const metric of metrics) {
      if (!seriesByMetric.has(metric.key)) {
        seriesByMetric.set(metric.key, {
          metricKey: metric.key,
          label: metric.name,
          unit: metric.unit,
          referenceRange: metric.referenceRange,
          points: [],
        });
      }
      const entry = seriesByMetric.get(metric.key);
      entry.points.push({
        docId: doc.id,
        title: doc.title,
        date: doc.report_date || doc.created_at,
        formattedDate: formatReportDate(doc.report_date || doc.created_at),
        value: metric.value,
        unit: metric.unit,
        status: metric.status,
        referenceRange: metric.referenceRange,
        isCurrent: doc.id === activeDocId,
      });
    }
  }

  const comparisons = [];
  for (const series of seriesByMetric.values()) {
    if (series.points.length < 2) continue;
    const touchesActive = activeDocId ? series.points.some((p) => p.docId === activeDocId) : true;
    if (!touchesActive) continue;

    const latest = series.points[series.points.length - 1];
    const previous = series.points[series.points.length - 2];
    const delta = Number((latest.value - previous.value).toFixed(2));
    const deltaPct = previous.value !== 0 ? Number(((delta / previous.value) * 100).toFixed(1)) : null;

    comparisons.push({
      ...series,
      latestValue: latest.value,
      previousValue: previous.value,
      delta,
      deltaPct,
    });
  }

  return comparisons;
}

export function buildStructuredAiPrompt({ doc, extractedText = '', userNotes = '', metrics = [] }) {
  const parts = [
    `Report Title: ${doc?.title || 'Medical Report'}`,
    `Report Type: ${inferReportCategory(doc?.title, doc?.file_name, doc?.mime_type, extractedText)}`,
    doc?.report_date ? `Report Date: ${doc.report_date}` : null,
    userNotes?.trim() ? `Patient Notes / Question:\n${userNotes.trim()}` : null,
  ].filter(Boolean);

  if (metrics.length > 0) {
    const metricLines = metrics
      .slice(0, 14)
      .map(
        (m) =>
          `- ${m.name}: ${m.displayValue}${m.unit !== '-' ? ` ${m.unit}` : ''} (Ref: ${m.referenceRange}, Flag: ${m.status})`
      )
      .join('\n');
    parts.push(`Extracted Lab Values:\n${metricLines}`);
  }

  if (extractedText?.trim()) {
    parts.push(`Report Text Excerpt:\n${extractedText.trim().slice(0, 2200)}`);
  }

  parts.push(
    [
      'Please provide a concise, educational, patient-friendly explanation without diagnosing, using ONLY facts present above and organizing your reply under these exact headings:',
      '### Plain-Language Summary',
      '### Key Findings & Values to Review',
      '### Medical Terms Explained',
      '### Questions to Ask Your Doctor',
      '### General Guidance & Follow-Up',
    ].join('\n')
  );

  return parts.join('\n\n').slice(0, 3900);
}

function cleanBulletLines(blockText) {
  return blockText
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*\u2022\d.)]+\s*/, '').trim())
    .filter(Boolean);
}

export function parseAiSections(rawAiText = '') {
  const text = String(rawAiText || '').trim();
  if (!text) return null;

  const headings = [
    { key: 'summary', regex: /###?\s*(?:\d+\.?\s*)?(?:Plain-Language Summary|AI Summary|Summary|Overview)\b/i },
    { key: 'findings', regex: /###?\s*(?:\d+\.?\s*)?(?:Key Findings.*|Important Findings|Abnormal Observations|Findings)\b/i },
    { key: 'terminology', regex: /###?\s*(?:\d+\.?\s*)?(?:Medical Terms Explained|AI Insights|Terminology.*)\b/i },
    { key: 'questions', regex: /###?\s*(?:\d+\.?\s*)?(?:Questions to Ask.*|Questions for Your Doctor)\b/i },
    { key: 'recommendations', regex: /###?\s*(?:\d+\.?\s*)?(?:General Guidance.*|Recommendations|Follow-Up.*)\b/i },
  ];

  const lines = text.split(/\r?\n/);
  const buckets = {
    summary: [],
    findings: [],
    terminology: [],
    questions: [],
    recommendations: [],
  };

  let activeKey = 'summary';
  let matchedStructuredHeading = false;

  for (const line of lines) {
    const found = headings.find((h) => h.regex.test(line));
    if (found) {
      activeKey = found.key;
      matchedStructuredHeading = true;
      continue;
    }
    buckets[activeKey].push(line);
  }

  if (!matchedStructuredHeading) {
    // Graceful support for legacy unstructured explanations generated previously
    const paragraphs = text
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    return {
      isStructured: false,
      summaryText: paragraphs[0] || text,
      findings: paragraphs.slice(1, 3),
      terminology: [],
      questions: [
        'Which measurements in this report are most important for my current symptoms or health goals?',
        'Do I need a follow-up test or repeat panel, and in what timeframe?',
      ],
      recommendations:
        paragraphs.length > 3
          ? paragraphs.slice(3).join(' ')
          : 'Please review the complete original report with a qualified clinician before making any treatment decisions.',
      rawText: text,
    };
  }

  return {
    isStructured: true,
    summaryText: buckets.summary.join('\n').trim() || text,
    findings: cleanBulletLines(buckets.findings.join('\n')),
    terminology: cleanBulletLines(buckets.terminology.join('\n')),
    questions: cleanBulletLines(buckets.questions.join('\n')),
    recommendations: buckets.recommendations.join('\n').trim(),
    rawText: text,
  };
}

export function loadStoredReportDetailsMap(userId) {
  if (!userId || typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveStoredReportDetails(userId, docId, details) {
  if (!userId || !docId || typeof window === 'undefined') return;
  try {
    const current = loadStoredReportDetailsMap(userId);
    const updated = {
      ...current,
      [docId]: {
        extractedText: details.extractedText || '',
        userNotes: details.userNotes || '',
        extractionStatus: details.extractionStatus || '',
        patientDetails: details.patientDetails || null,
        metrics: Array.isArray(details.metrics) ? details.metrics : [],
        updatedAt: new Date().toISOString(),
      },
    };
    window.localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors without breaking UI
  }
}

export function removeStoredReportDetails(userId, docId) {
  if (!userId || !docId || typeof window === 'undefined') return;
  try {
    const current = loadStoredReportDetailsMap(userId);
    if (!(docId in current)) return;
    const next = { ...current };
    delete next[docId];
    window.localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

export function uploadReportWithProgress({ formData, accessToken, onProgress }) {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/medical-documents', true);

    if (accessToken) {
      xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        const pct = Math.min(99, Math.max(5, Math.round((event.loaded / event.total) * 100)));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (typeof onProgress === 'function') {
        onProgress(100);
      }
      let data = null;
      try {
        data = JSON.parse(xhr.responseText || '{}');
      } catch {
        data = null;
      }
      const ok = xhr.status >= 200 && xhr.status < 300;
      resolve({
        ok,
        status: xhr.status,
        data: data || {
          success: ok,
          error: ok ? undefined : `Upload failed with status ${xhr.status}`,
        },
      });
    };

    xhr.onerror = () => {
      resolve({
        ok: false,
        status: 0,
        data: {
          success: false,
          error: 'Network error while uploading the medical report. Please try again.',
        },
      });
    };

    xhr.send(formData);
  });
}
