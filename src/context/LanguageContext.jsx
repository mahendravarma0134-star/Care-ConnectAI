import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const TRANSLATIONS = {
  en: {
    askAiTooltip: 'Ask Care Connect AI',
    aiAssistantTitle: 'Care Connect AI',
    aiWelcome:
      'Hello! Speak or type your symptoms in English, Telugu, Hindi, or Telugu-English mixed language. I provide general health information only — never a diagnosis or prescription.',
    call112Now: 'CALL 112 NOW',
    findNearestHospital: 'FIND NEAREST HOSPITAL',
    shareWithTrustedContact: 'SHARE LOCATION WITH TRUSTED CONTACT',
    emergencyAlertHeading: '🚨 EMERGENCY ALERT',
    emergencyAlertTitle: 'Possible medical emergency detected',
    emergencyAlertBody:
      'Your symptoms may require immediate medical attention. Do not wait for an AI response.',
    findHospitalsNearYou: 'Find Hospitals Near You',
    findHospitalsDesc:
      'Allow location access to discover nearby hospitals and emergency medical facilities.',
    enableMyLocation: 'Enable My Location',
    enterLocationManually: 'Enter Location Manually',
    largeText: 'Large Readable Text',
    highContrast: 'High Contrast Mode',
    languageLabel: 'Language',
  },
  te: {
    askAiTooltip: 'Care Connect AI ని అడగండి',
    aiAssistantTitle: 'Care Connect AI',
    aiWelcome:
      'నమస్కారం! మీ ఆరోగ్య లక్షణాలను తెలుగు, ఇంగ్లీష్, హిందీ లేదా తెలుగు-ఇంగ్లీష్ లో మాట్లాడండి లేదా టైప్ చేయండి. ఇది కేవలం సాధారణ ఆరోగ్య సమాచారం మాత్రమే — వైద్య నిర్ధారణ లేదా మందుల చీటీ కాదు.',
    call112Now: 'వెంటనే 112 కు కాల్ చేయండి',
    findNearestHospital: 'సమీప ఆసుపత్రిని కనుగొనండి',
    shareWithTrustedContact: 'నమ్మకమైన వ్యక్తికి లొకేషన్ పంపండి',
    emergencyAlertHeading: '🚨 EMERGENCY ALERT',
    emergencyAlertTitle: 'అత్యవసర వైద్య పరిస్థితి గుర్తించబడింది',
    emergencyAlertBody:
      'మీ లక్షణాలకు తక్షణ వైద్య సహాయం అవసరం కావచ్చు. AI సమాధానం కోసం వేచి ఉండకండి.',
    findHospitalsNearYou: 'మీ సమీపంలోని ఆసుపత్రులను కనుగొనండి',
    findHospitalsDesc:
      'సమీప ఆసుపత్రులు మరియు అత్యవసర వైద్య కేంద్రాలను చూడటానికి లొకేషన్ అనుమతి ఇవ్వండి.',
    enableMyLocation: 'నా లొకేషన్ ప్రారంభించండి',
    enterLocationManually: 'లొకేషన్ మాన్యువల్‌గా నమోదు చేయండి',
    largeText: 'పెద్ద అక్షరాలు',
    highContrast: 'హై కాంట్రాస్ట్ మోడ్',
    languageLabel: 'భాష',
  },
  hi: {
    askAiTooltip: 'Care Connect AI से पूछें',
    aiAssistantTitle: 'Care Connect AI',
    aiWelcome:
      'नमस्ते! अपने लक्षण हिंदी, अंग्रेज़ी या तेलुगु में बोलें या लिखें। यह केवल सामान्य स्वास्थ्य जानकारी है — चिकित्सकीय निदान या दवा का पर्चा नहीं।',
    call112Now: 'अभी 112 पर कॉल करें',
    findNearestHospital: 'नजदीकी अस्पताल खोजें',
    shareWithTrustedContact: 'विश्वसनीय संपर्क के साथ लोकेशन साझा करें',
    emergencyAlertHeading: '🚨 EMERGENCY ALERT',
    emergencyAlertTitle: 'संभावित चिकित्सा आपातकाल की पहचान हुई',
    emergencyAlertBody:
      'आपके लक्षणों के लिए तुरंत चिकित्सा सहायता की आवश्यकता हो सकती है। AI उत्तर का इंतजार न करें।',
    findHospitalsNearYou: 'अपने पास के अस्पताल खोजें',
    findHospitalsDesc:
      'नजदीकी अस्पतालों और आपातकालीन चिकित्सा केंद्रों को देखने के लिए लोकेशन अनुमति दें।',
    enableMyLocation: 'मेरी लोकेशन चालू करें',
    enterLocationManually: 'लोकेशन मैन्युअल दर्ज करें',
    largeText: 'बड़ा पठनीय टेक्स्ट',
    highContrast: 'हाई कंट्रास्ट मोड',
    languageLabel: 'भाषा',
  },
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    const saved = localStorage.getItem('cc_language');
    return saved === 'te' || saved === 'hi' ? saved : 'en';
  });
  const [largeText, setLargeText] = useState(
    () => localStorage.getItem('cc_large_text') === '1'
  );
  const [highContrast, setHighContrast] = useState(
    () => localStorage.getItem('cc_high_contrast') === '1'
  );

  useEffect(() => {
    localStorage.setItem('cc_language', language);
    document.documentElement.lang =
      language === 'te' ? 'te' : language === 'hi' ? 'hi' : 'en';
  }, [language]);

  useEffect(() => {
    localStorage.setItem('cc_large_text', largeText ? '1' : '0');
    document.documentElement.classList.toggle('a11y-large-text', largeText);
  }, [largeText]);

  useEffect(() => {
    localStorage.setItem('cc_high_contrast', highContrast ? '1' : '0');
    document.documentElement.classList.toggle('a11y-high-contrast', highContrast);
  }, [highContrast]);

  const t = useCallback(
    (key) => TRANSLATIONS[language]?.[key] || TRANSLATIONS.en[key] || key,
    [language]
  );

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        largeText,
        setLargeText,
        highContrast,
        setHighContrast,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }
  return ctx;
}
