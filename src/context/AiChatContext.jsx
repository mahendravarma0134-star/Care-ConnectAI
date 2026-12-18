import { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api.js';
import { speakText, stopSpeaking } from '../lib/voice.js';
import { useAuth } from './AuthContext.jsx';
import { useLanguage } from './LanguageContext.jsx';

const AiChatContext = createContext(null);

export function AiChatProvider({ children }) {
  const { accessToken } = useAuth();
  const { language, t } = useLanguage();

  const [sessionId, setSessionId] = useState(
    () => crypto.randomUUID?.() || `sess-${Date.now()}`
  );
  const [speechLang, setSpeechLang] = useState('auto'); // 'auto' | 'en' | 'te' | 'hi'
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState(null);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content: t('aiWelcome'),
      detectedLanguage: language,
      emergencyAssessment: null,
      adminEmailNotification: null,
      emergencyId: null,
      isError: false,
    },
  ]);
  const [sending, setSending] = useState(false);
  // Persists until the user explicitly acknowledges it
  const [activeEmergencyAlert, setActiveEmergencyAlert] = useState(null);

  useEffect(() => {
    const welcomeText = t('aiWelcome');
    setMessages((prev) =>
      prev.map((m) =>
        m.id === 'welcome' ? { ...m, content: welcomeText, detectedLanguage: language } : m
      )
    );
  }, [language, t]);

  const pollAdminNotification = (emergencyId) => {
    setTimeout(async () => {
      const res = await apiRequest(
        `/api/emergency/notify?emergencyId=${encodeURIComponent(emergencyId)}`
      );
      if (res.ok && res.data?.found) {
        const updatedStatus = {
          emergencyId,
          status: res.data.status,
          message: res.data.message,
          messageId: res.data.messageId,
          error: res.data.error,
          updatedAt: res.data.updatedAt,
        };
        setActiveEmergencyAlert((prev) =>
          prev && prev.emergencyId === emergencyId
            ? { ...prev, adminEmailNotification: updatedStatus }
            : prev
        );
        setMessages((prev) =>
          prev.map((m) =>
            m.emergencyId === emergencyId
              ? { ...m, adminEmailNotification: updatedStatus }
              : m
          )
        );
      }
    }, 1500);
  };

  const toggleSpeakMessage = (msg) => {
    if (speakingMessageId === msg.id) {
      stopSpeaking();
      setSpeakingMessageId(null);
      return;
    }
    const ttsLang =
      msg.detectedLanguage === 'te' || msg.detectedLanguage === 'te-en'
        ? 'te'
        : msg.detectedLanguage === 'hi'
          ? 'hi'
          : 'en';
    setSpeakingMessageId(msg.id);
    speakText(msg.content, ttsLang, () => setSpeakingMessageId(null));
  };

  const sendMessage = async (rawText, overrideLang) => {
    const text = rawText.trim();
    if (!text || sending) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      detectedLanguage: null,
      emergencyAssessment: null,
      adminEmailNotification: null,
      emergencyId: null,
      isError: false,
    };

    const historyPayload = messages
      .filter((m) => m.id !== 'welcome' && !m.isError)
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    const requestLang = overrideLang || speechLang;

    const res = await apiRequest(
      '/api/health-chat',
      {
        method: 'POST',
        body: JSON.stringify({
          message: text,
          sessionId,
          language: requestLang,
          history: historyPayload,
        }),
      },
      accessToken
    );

    setSending(false);

    if (res.data?.sessionId) {
      setSessionId(res.data.sessionId);
    }

    const assessment = res.data?.emergencyAssessment || null;
    const emergencyId = res.data?.emergencyId || null;
    const adminEmailNotification = res.data?.adminEmailNotification || null;
    const detectedLanguage =
      res.data?.detectedLanguage || assessment?.detectedLanguage || language;

    if (assessment?.emergencyDetected) {
      setActiveEmergencyAlert({
        emergencyId,
        assessment,
        adminEmailNotification,
      });
      if (adminEmailNotification?.status === 'pending' && emergencyId) {
        pollAdminNotification(emergencyId);
      }
    }

    if (res.ok && res.data?.reply) {
      const assistantMsg = {
        id: `asst-${Date.now()}`,
        role: 'assistant',
        content: res.data.reply,
        detectedLanguage,
        emergencyAssessment: assessment,
        adminEmailNotification,
        emergencyId,
        isError: false,
      };
      setMessages((prev) => [...prev, assistantMsg]);

      if (autoSpeak) {
        const ttsLang =
          detectedLanguage === 'te' || detectedLanguage === 'te-en'
            ? 'te'
            : detectedLanguage === 'hi'
              ? 'hi'
              : 'en';
        setSpeakingMessageId(assistantMsg.id);
        speakText(assistantMsg.content, ttsLang, () => setSpeakingMessageId(null));
      }
      return;
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `err-${Date.now()}`,
        role: 'assistant',
        content:
          res.data?.error ||
          'Unable to reach Care Connect AI right now. If this is an emergency, call 112 immediately.',
        detectedLanguage,
        emergencyAssessment: assessment,
        adminEmailNotification,
        emergencyId,
        isError: true,
      },
    ]);
  };

  const acknowledgeEmergencyAlert = () => {
    setActiveEmergencyAlert(null);
  };

  const clearConversation = () => {
    stopSpeaking();
    setSpeakingMessageId(null);
    setSessionId(crypto.randomUUID?.() || `sess-${Date.now()}`);
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        content: t('aiWelcome'),
        detectedLanguage: language,
        emergencyAssessment: null,
        adminEmailNotification: null,
        emergencyId: null,
        isError: false,
      },
    ]);
  };

  return (
    <AiChatContext.Provider
      value={{
        sessionId,
        messages,
        sending,
        speechLang,
        setSpeechLang,
        autoSpeak,
        setAutoSpeak,
        speakingMessageId,
        toggleSpeakMessage,
        activeEmergencyAlert,
        setActiveEmergencyAlert,
        acknowledgeEmergencyAlert,
        sendMessage,
        clearConversation,
      }}
    >
      {children}
    </AiChatContext.Provider>
  );
}

export function useAiChat() {
  const ctx = useContext(AiChatContext);
  if (!ctx) {
    throw new Error('useAiChat must be used inside AiChatProvider');
  }
  return ctx;
}
