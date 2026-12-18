import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Loader2,
  Mic,
  MicOff,
  Send,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PublicHeader } from '../components/PublicHeader.jsx';
import { Footer } from '../components/Footer.jsx';
import { RedEmergencyAlert } from '../components/RedEmergencyAlert.jsx';
import { useAiChat } from '../context/AiChatContext.jsx';
import { useVoiceInput } from '../lib/voice.js';

const STARTER_PROMPTS = [
  'I have a mild fever and body ache since yesterday',
  'Naku 2 days nundi cold and headache undi, em cheyyali?',
  'मुझे कल से हल्का बुखार और सिरदर्द है',
  'I have severe chest pain and difficulty breathing',
];

export function AiAssistantPage() {
  const {
    messages,
    sending,
    speechLang,
    setSpeechLang,
    autoSpeak,
    setAutoSpeak,
    speakingMessageId,
    toggleSpeakMessage,
    activeEmergencyAlert,
    acknowledgeEmergencyAlert,
    sendMessage,
    clearConversation,
  } = useAiChat();
  const [input, setInput] = useState('');
  const [detectedSpeechLang, setDetectedSpeechLang] = useState('');
  const listRef = useRef(null);

  const {
    listening,
    transcribing,
    voiceError,
    permissionState,
    toggleListening,
  } = useVoiceInput({
    speechLang,
    onTranscript: (text) => setInput(text),
    onLanguageDetected: (lang) => setDetectedSpeechLang(lang),
  });

  useEffect(() => {
    document.title = 'AI Health Assistant — Care Connect AI';
  }, []);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, sending, activeEmergencyAlert]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const text = input;
    setInput('');
    await sendMessage(text);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicHeader />
      <main className="relative isolate flex flex-1 flex-col overflow-hidden">
        <img
          src="/assets/ai-chatbot-assistant-3d.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-20 size-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-b from-sky-50/30 via-white/15 to-sky-100/35"
        />

        <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-8 sm:px-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-white/80 bg-white/78 p-4 shadow-soft backdrop-blur-md">
            <div className="flex items-center gap-3">
              <img src="/assets/robot-3d.webp" alt="" className="h-12 w-auto shrink-0" />
              <div>
                <h1 className="text-2xl font-extrabold text-navy sm:text-3xl">
                  Multilingual Voice &amp; AI Health Assistant
                </h1>
                <p className="text-xs text-muted-foreground">
                  General health information only — does not replace professional medical
                  care. In emergencies, call 112.
                </p>
              </div>
            </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Voice & chat language"
              value={speechLang}
              onChange={(e) => setSpeechLang(e.target.value)}
              className="h-9 cursor-pointer rounded-lg border border-input bg-card px-3 text-xs font-semibold text-navy"
            >
              <option value="auto">Auto Detect (EN / TE / HI)</option>
              <option value="en">English</option>
              <option value="te">తెలుగు (Telugu)</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>

            <button
              type="button"
              onClick={() => setAutoSpeak((v) => !v)}
              className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                autoSpeak
                  ? 'border-primary bg-secondary text-primary'
                  : 'border-input bg-card text-navy hover:bg-accent'
              }`}
            >
              {autoSpeak ? (
                <Volume2 className="size-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="size-3.5" aria-hidden="true" />
              )}
              {autoSpeak ? 'Auto-Speak On' : 'Auto-Speak Off'}
            </button>

            <button
              type="button"
              onClick={clearConversation}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-card px-3 text-xs font-semibold text-navy hover:bg-accent"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              Clear Chat
            </button>
          </div>
        </div>

        {/* Sticky Unacknowledged Red Emergency Alert Banner */}
        {activeEmergencyAlert && (
          <div className="mb-4">
            <RedEmergencyAlert
              assessment={activeEmergencyAlert.assessment}
              emergencyId={activeEmergencyAlert.emergencyId}
              adminEmailNotification={activeEmergencyAlert.adminEmailNotification}
              onAcknowledge={acknowledgeEmergencyAlert}
            />
          </div>
        )}

        <div className="mb-4 flex flex-wrap gap-2">
          {STARTER_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => sendMessage(prompt)}
              disabled={sending}
              className="cursor-pointer rounded-full border border-white/85 bg-white/85 px-3.5 py-1.5 text-xs font-medium text-ink shadow-soft backdrop-blur-sm transition-colors hover:border-primary hover:bg-white hover:text-primary disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>

        <section className="flex flex-1 flex-col overflow-hidden rounded-3xl border border-white/85 bg-white/78 shadow-lift backdrop-blur-md">
          <div
            ref={listRef}
            className="flex-1 space-y-4 overflow-y-auto p-5"
            style={{ minHeight: '22rem', maxHeight: '36rem' }}
          >
            {messages.map((m) => (
              <div key={m.id} className="space-y-3">
                <div
                  className={`flex items-start gap-2.5 ${
                    m.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {m.role === 'assistant' && (
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                      <Bot className="size-4" aria-hidden="true" />
                    </span>
                  )}
                  <div className="max-w-[85%]">
                    <div
                      className={`rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${
                        m.role === 'user'
                          ? 'bg-electric text-white'
                          : m.isError
                            ? 'border border-amber-300 bg-warning-soft text-ink'
                            : 'border bg-background text-ink'
                      }`}
                    >
                      {m.content}
                    </div>
                    {m.role === 'assistant' && !m.isError && (
                      <div className="mt-1.5 flex items-center gap-3 px-1">
                        <button
                          type="button"
                          onClick={() => toggleSpeakMessage(m)}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                          {speakingMessageId === m.id ? (
                            <>
                              <VolumeX className="size-3.5" aria-hidden="true" />
                              Stop Voice
                            </>
                          ) : (
                            <>
                              <Volume2 className="size-3.5" aria-hidden="true" />
                              Listen to Response
                            </>
                          )}
                        </button>
                        {m.detectedLanguage && (
                          <span className="text-[11px] text-muted-foreground">
                            Lang: {m.detectedLanguage.toUpperCase()}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {m.emergencyAssessment?.emergencyDetected && (
                  <RedEmergencyAlert
                    assessment={m.emergencyAssessment}
                    emergencyId={m.emergencyId}
                    adminEmailNotification={m.adminEmailNotification}
                  />
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin text-primary" />
                Evaluating symptoms and checking safety rules...
              </div>
            )}
          </div>

          {(listening || transcribing || voiceError || detectedSpeechLang) && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-secondary/70 px-4 py-2 text-xs">
              <div>
                {listening && (
                  <span className="font-bold text-red-700">
                    🎙 Listening — speak in Telugu, English, Hindi, or mixed speech. Edit
                    recognized text below before sending.
                  </span>
                )}
                {transcribing && (
                  <span className="font-bold text-primary">
                    Transcribing voice recording with Gemini...
                  </span>
                )}
                {voiceError && (
                  <span className="font-semibold text-red-700">{voiceError}</span>
                )}
                {!listening && !transcribing && !voiceError && detectedSpeechLang && (
                  <span className="text-muted-foreground">
                    Detected spoken language: <strong>{detectedSpeechLang}</strong> (you
                    can edit the text below before sending)
                  </span>
                )}
              </div>
              {permissionState === 'granted' && (
                <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success">
                  Mic Allowed
                </span>
              )}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t bg-background/60 p-4"
          >
            <button
              type="button"
              onClick={toggleListening}
              disabled={transcribing}
              aria-label={listening ? 'Stop voice input' : 'Start voice input'}
              title={listening ? 'Stop recording' : 'Click to speak symptoms'}
              className={`inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition-colors ${
                listening
                  ? 'animate-pulse bg-red-600 text-white'
                  : 'border border-input bg-card text-navy hover:bg-secondary'
              }`}
            >
              {listening ? (
                <>
                  <MicOff className="size-4" aria-hidden="true" />
                  Stop
                </>
              ) : (
                <>
                  <Mic className="size-4" aria-hidden="true" />
                  Speak
                </>
              )}
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Speak or type symptoms in Telugu, English, Hindi, or Tenglish (edit before sending)..."
              aria-label="Describe symptoms"
              className="flex h-11 w-full rounded-xl border border-input bg-card px-4 text-sm focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-electric px-5 text-sm font-semibold text-white shadow hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="size-4" aria-hidden="true" />
              Send
            </button>
          </form>
        </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
