import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Loader2,
  Mic,
  MicOff,
  Minimize2,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAiChat } from '../context/AiChatContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useVoiceInput } from '../lib/voice.js';
import { RedEmergencyAlert } from './RedEmergencyAlert.jsx';

export function FloatingAiAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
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
  const { t } = useLanguage();
  const scrollRef = useRef(null);

  const {
    listening,
    transcribing,
    voiceError,
    toggleListening,
  } = useVoiceInput({
    speechLang,
    onTranscript: (text) => setInput(text),
  });

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [open, messages, sending, activeEmergencyAlert]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const msg = input;
    setInput('');
    await sendMessage(msg);
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
      {open && (
        <section
          aria-label="Care Connect AI Assistant Drawer"
          className="mb-3 flex h-[min(36rem,calc(100vh-7rem))] w-[min(25rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border bg-card shadow-lift"
        >
          <header className="flex items-center justify-between gap-2 bg-linear-to-r from-navy to-primary px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-full bg-white/20">
                <Bot className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-bold leading-tight">
                  {t('aiAssistantTitle')}
                </h2>
                <p className="text-[11px] text-white/80">
                  Voice &amp; Text · Call 112 in emergencies
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <select
                aria-label="Select chat language"
                value={speechLang}
                onChange={(e) => setSpeechLang(e.target.value)}
                className="cursor-pointer rounded-md bg-white/15 px-1.5 py-1 text-[11px] font-semibold text-white outline-hidden"
              >
                <option value="auto" className="text-ink">
                  Auto
                </option>
                <option value="en" className="text-ink">
                  EN
                </option>
                <option value="te" className="text-ink">
                  తెలుగు
                </option>
                <option value="hi" className="text-ink">
                  हिन्दी
                </option>
              </select>

              <button
                type="button"
                onClick={() => setAutoSpeak((v) => !v)}
                aria-label={autoSpeak ? 'Mute auto voice replies' : 'Auto-speak replies'}
                title={autoSpeak ? 'Auto-speak On' : 'Auto-speak Off'}
                className={`cursor-pointer rounded-md p-1.5 ${
                  autoSpeak ? 'bg-white/30' : 'hover:bg-white/20'
                }`}
              >
                {autoSpeak ? (
                  <Volume2 className="size-4" aria-hidden="true" />
                ) : (
                  <VolumeX className="size-4" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={clearConversation}
                aria-label="Clear conversation"
                title="Clear conversation"
                className="cursor-pointer rounded-md p-1.5 hover:bg-white/20"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Minimize chat"
                title="Minimize"
                className="cursor-pointer rounded-md p-1.5 hover:bg-white/20"
              >
                <Minimize2 className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close chat"
                className="cursor-pointer rounded-md p-1.5 hover:bg-white/20"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto bg-background p-3.5"
          >
            {activeEmergencyAlert && (
              <RedEmergencyAlert
                assessment={activeEmergencyAlert.assessment}
                emergencyId={activeEmergencyAlert.emergencyId}
                adminEmailNotification={activeEmergencyAlert.adminEmailNotification}
                onAcknowledge={acknowledgeEmergencyAlert}
                compact
              />
            )}

            {messages.map((m) => (
              <div key={m.id} className="space-y-2">
                <div
                  className={`flex flex-col ${
                    m.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-electric text-white'
                        : m.isError
                          ? 'border border-amber-300 bg-warning-soft text-ink'
                          : 'border bg-card text-ink shadow-soft'
                    }`}
                  >
                    {m.content}
                  </div>
                  {m.role === 'assistant' && !m.isError && (
                    <button
                      type="button"
                      onClick={() => toggleSpeakMessage(m)}
                      className="mt-1 inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                    >
                      {speakingMessageId === m.id ? (
                        <>
                          <VolumeX className="size-3.5" />
                          Stop voice
                        </>
                      ) : (
                        <>
                          <Volume2 className="size-3.5" />
                          Listen
                        </>
                      )}
                    </button>
                  )}
                </div>

                {m.emergencyAssessment?.emergencyDetected && (
                  <RedEmergencyAlert
                    assessment={m.emergencyAssessment}
                    emergencyId={m.emergencyId}
                    adminEmailNotification={m.adminEmailNotification}
                    compact
                  />
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                Checking symptoms and safety rules...
              </div>
            )}
          </div>

          {(voiceError || listening || transcribing) && (
            <div className="border-t bg-secondary/70 px-3 py-1.5 text-[11px]">
              {listening && (
                <span className="font-semibold text-red-700">
                  Listening... speak in Telugu, English, or Hindi (click mic again to stop)
                </span>
              )}
              {transcribing && (
                <span className="font-semibold text-primary">
                  Transcribing voice with Gemini...
                </span>
              )}
              {voiceError && <span className="font-medium text-red-700">{voiceError}</span>}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-1.5 border-t bg-card p-3"
          >
            <button
              type="button"
              onClick={toggleListening}
              disabled={transcribing}
              aria-label={listening ? 'Stop voice input' : 'Start voice input'}
              title={listening ? 'Stop recording' : 'Speak symptoms'}
              className={`inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl transition-colors ${
                listening
                  ? 'animate-pulse bg-red-600 text-white'
                  : 'border border-input bg-background text-navy hover:bg-secondary'
              }`}
            >
              {listening ? (
                <MicOff className="size-4" aria-hidden="true" />
              ) : (
                <Mic className="size-4" aria-hidden="true" />
              )}
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Speak or type symptoms (edit before sending)..."
              aria-label="Message Care Connect AI"
              className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
            />

            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-electric text-white shadow transition-colors hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="size-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      <div className="group relative flex justify-end">
        <span className="pointer-events-none absolute bottom-full right-0 mb-2 hidden whitespace-nowrap rounded-full bg-navy px-3 py-1 text-xs font-semibold text-white shadow-soft group-hover:block">
          {t('askAiTooltip')}
        </span>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={t('askAiTooltip')}
          aria-expanded={open}
          className="ai-fab-3d flex size-14 cursor-pointer items-center justify-center rounded-full text-white transition-all hover:scale-105 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="relative flex items-center justify-center">
            <Bot className="size-7" aria-hidden="true" />
            <span className="absolute -right-1 -top-1 size-2.5 animate-ping rounded-full bg-white/80" />
            <span className="absolute -right-1 -top-1 size-2.5 rounded-full bg-white" />
          </span>
        </button>
      </div>
    </div>
  );
}
