import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from './api.js';

export function detectClientLanguage(text) {
  if (!text) return 'en';
  if (/[\u0C00-\u0C7F]/.test(text)) {
    return /[a-zA-Z]{3,}/.test(text) ? 'te-en' : 'te';
  }
  if (/[\u0900-\u097F]/.test(text)) {
    return 'hi';
  }
  if (
    /\b(naku|naaku|meeku|undi|unnayi|ledu|noppi|jwaram|jallu|cheyyali|vundi|vastundi|em|konchem|nundi|chati|swasa)\b/i.test(
      text
    )
  ) {
    return 'te-en';
  }
  if (
    /\b(mujhe|mera|meri|dard|bukhar|saans|nahi|kya|seene|chhati|behosh|takleef)\b/i.test(
      text
    )
  ) {
    return 'hi';
  }
  return 'en';
}

export function cleanTextForSpeech(text) {
  return String(text || '')
    .replace(/[*#_`~>-]/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSpeechSynthesisSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking() {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(text, language = 'en', onEnd) {
  if (!isSpeechSynthesisSupported()) {
    if (onEnd) onEnd();
    return false;
  }

  window.speechSynthesis.cancel();
  const clean = cleanTextForSpeech(text);
  if (!clean) {
    if (onEnd) onEnd();
    return false;
  }

  const utterance = new SpeechSynthesisUtterance(clean);
  const langTag =
    language === 'te'
      ? 'te-IN'
      : language === 'hi'
        ? 'hi-IN'
        : 'en-IN';
  utterance.lang = langTag;
  utterance.rate = 0.96;

  const voices = window.speechSynthesis.getVoices();
  const prefix = langTag.split('-')[0];
  const matchedVoice =
    voices.find((v) => v.lang.toLowerCase() === langTag.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en'));

  if (matchedVoice) {
    utterance.voice = matchedVoice;
  }

  utterance.onend = () => {
    if (onEnd) onEnd();
  };
  utterance.onerror = () => {
    if (onEnd) onEnd();
  };

  window.speechSynthesis.speak(utterance);
  return true;
}

export function useVoiceInput({ speechLang = 'auto', onTranscript, onLanguageDetected }) {
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceMode, setVoiceMode] = useState(null); // 'speech' | 'recorder'
  const [voiceError, setVoiceError] = useState('');
  const [permissionState, setPermissionState] = useState('idle'); // 'idle' | 'granted' | 'denied'

  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopStream();
    };
  }, [stopStream]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    setListening(false);
  }, []);

  const startMediaRecorder = useCallback(
    async (stream) => {
      if (typeof MediaRecorder === 'undefined') {
        stopStream();
        setVoiceError(
          'Voice recording is not supported in this browser. Please type your message.'
        );
        return;
      }

      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      setVoiceMode('recorder');
      setListening(true);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stopStream();
        setListening(false);
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        chunksRef.current = [];
        if (blob.size < 200) {
          setVoiceError('No audio captured. Click the mic and speak clearly, then click stop.');
          return;
        }

        setTranscribing(true);
        const fd = new FormData();
        fd.append('audio', blob, 'voice-input.webm');
        fd.append('language', speechLang);

        const res = await apiRequest('/api/voice/transcribe', {
          method: 'POST',
          body: fd,
        });
        setTranscribing(false);

        if (res.ok && res.data?.transcript) {
          onTranscript(res.data.transcript);
          if (onLanguageDetected && res.data.detectedLanguage) {
            onLanguageDetected(res.data.detectedLanguage);
          }
        } else {
          setVoiceError(
            res.data?.error || 'Could not transcribe voice audio. Please type your message.'
          );
        }
      };

      recorder.start();
    },
    [onLanguageDetected, onTranscript, speechLang, stopStream]
  );

  const toggleListening = useCallback(async () => {
    setVoiceError('');
    if (listening) {
      stopListening();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError(
        'Microphone access is unavailable in this browser. Please type your message.'
      );
      return;
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setPermissionState('granted');
    } catch {
      setPermissionState('denied');
      setVoiceError(
        'Microphone permission denied. Please allow microphone access in your browser or type your symptoms below.'
      );
      return;
    }

    const SpeechRecognitionCtor =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    // Use Web Speech API when available and a specific language or en-IN auto mode is active;
    // automatically fall back to MediaRecorder + Gemini /api/voice/transcribe if unavailable or network-blocked.
    if (SpeechRecognitionCtor && speechLang !== 'gemini-audio') {
      try {
        const recognition = new SpeechRecognitionCtor();
        recognitionRef.current = recognition;
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang =
          speechLang === 'te'
            ? 'te-IN'
            : speechLang === 'hi'
              ? 'hi-IN'
              : 'en-IN';

        setVoiceMode('speech');
        setListening(true);

        let hadResult = false;
        recognition.onresult = (event) => {
          hadResult = true;
          let fullText = '';
          for (let i = 0; i < event.results.length; i += 1) {
            fullText += event.results[i][0].transcript;
          }
          const trimmed = fullText.trim();
          onTranscript(trimmed);
          if (onLanguageDetected && trimmed) {
            onLanguageDetected(detectClientLanguage(trimmed));
          }
        };

        recognition.onerror = (ev) => {
          recognitionRef.current = null;
          setListening(false);
          if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
            stopStream();
            setPermissionState('denied');
            setVoiceError('Microphone permission is blocked by browser settings.');
            return;
          }
          if (!hadResult && (ev.error === 'network' || ev.error === 'language-not-supported')) {
            // Fall back cleanly to MediaRecorder + Gemini audio transcription
            startMediaRecorder(stream);
            return;
          }
          stopStream();
          if (ev.error !== 'aborted' && ev.error !== 'no-speech') {
            setVoiceError(`Voice recognition issue (${ev.error}). You can edit or type below.`);
          }
        };

        recognition.onend = () => {
          if (mediaRecorderRef.current?.state === 'recording') return;
          recognitionRef.current = null;
          setListening(false);
          stopStream();
        };

        recognition.start();
        return;
      } catch {
        // Fallback below
      }
    }

    await startMediaRecorder(stream);
  }, [
    listening,
    onLanguageDetected,
    onTranscript,
    speechLang,
    startMediaRecorder,
    stopListening,
    stopStream,
  ]);

  return {
    listening,
    transcribing,
    voiceMode,
    voiceError,
    permissionState,
    toggleListening,
    stopListening,
  };
}
