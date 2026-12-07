'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Loader2,
  MapPin,
  Mic,
  MicOff,
  Navigation,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { SALVADOR_NEIGHBORHOODS } from '@/lib/salvador-neighborhoods';
import { OccurrenceRecord } from '@/lib/tranquility';

interface AssistantModalProps {
  isOpen: boolean;
  defaultBairro: string;
  occurrences: OccurrenceRecord[];
  onToggle: () => void;
  onClose: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Olá! Pergunte sobre o risco ou movimentação em qualquer bairro de Salvador.',
};

export function AssistantModal({
  isOpen,
  defaultBairro,
  occurrences,
  onToggle,
  onClose,
}: AssistantModalProps) {
  const [centerBairro, setCenterBairro] = useState(defaultBairro || 'Barra');
  const [hasManualBairro, setHasManualBairro] = useState(false);
  const [useGps, setUseGps] = useState(false);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsBusy, setGpsBusy] = useState(false);

  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [voiceSpeakEnabled, setVoiceSpeakEnabled] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeBairro = hasManualBairro ? centerBairro : defaultBairro || centerBairro || 'Barra';

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      recognitionRef.current?.stop();
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages, loading]);

  const speakText = (text: string) => {
    if (!voiceSpeakEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'pt-BR';
      utterance.rate = 1.03;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore synthesis errors
    }
  };

  const handleRequestGps = () => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      setError('Geolocalização não disponível neste navegador.');
      return;
    }
    setGpsBusy(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setUseGps(true);
        setGpsBusy(false);
      },
      () => {
        setGpsBusy(false);
        setUseGps(false);
        setError('Não foi possível obter o GPS. Escolha um bairro.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleToggleVoiceInput = () => {
    if (typeof window === 'undefined') return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Microfone não suportado neste navegador. Digite abaixo.');
      return;
    }

    setError(null);
    const rec = new SpeechRec();
    rec.lang = 'pt-BR';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? '';
      if (transcript.trim()) {
        setQuestion(transcript.trim());
      }
      setListening(false);
    };
    rec.onerror = () => {
      setListening(false);
      setError('Não foi possível capturar áudio.');
    };
    rec.onend = () => {
      setListening(false);
    };
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const sendQuestion = async (rawText: string) => {
    const clean = rawText.trim();
    if (clean.length < 3 || loading) return;

    const historyPayload = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-10)
      .map((m) => ({ role: m.role, text: m.text }));

    setError(null);
    setQuestion('');
    setMessages((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: 'user', text: clean },
    ]);
    setLoading(true);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: clean,
          history: historyPayload,
          centerBairro: activeBairro,
          centerLat: useGps ? gpsCoords?.lat : undefined,
          centerLng: useGps ? gpsCoords?.lng : undefined,
          occurrences: occurrences.slice(0, 120),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Erro ao consultar a IA.');
      } else {
        const answer = String(data.answer ?? '');
        setMessages((prev) => [
          ...prev,
          { id: `a_${Date.now()}`, role: 'assistant', text: answer },
        ]);
        speakText(answer);
      }
    } catch {
      setError('Falha de conexão com a IA.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetChat = () => {
    setError(null);
    setMessages([WELCOME_MESSAGE]);
  };

  const suggestedQuestions = [
    `Como está ${activeBairro}?`,
    'Bairros em alerta?',
    'Risco na Barra?',
  ];

  return (
    <>
      {/* Bottom-right Floating Conversational AI Launcher */}
      <button
        type="button"
        data-testid="floating-ai-button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Fechar IA conversacional' : 'Abrir IA conversacional'}
        className="fixed bottom-4 right-3.5 sm:bottom-5 sm:right-5 z-40 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1E40AF] px-3.5 py-2.5 sm:px-4 sm:py-3 text-xs font-semibold text-white shadow-[0_12px_30px_rgba(7,28,86,0.36)] ring-1 ring-white/20 transition-all duration-150 hover:scale-[1.03] hover:bg-[#0C2978] hover:shadow-[0_16px_36px_rgba(7,28,86,0.45)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22C55E]"
      >
        {isOpen ? (
          <X className="h-4 w-4 shrink-0 text-[#34F59D]" aria-hidden="true" />
        ) : (
          <Sparkles className="h-4 w-4 shrink-0 text-[#34F59D]" aria-hidden="true" />
        )}
        <span className="whitespace-nowrap">
          {isOpen ? 'Fechar IA' : 'IA · Como está meu bairro?'}
        </span>
      </button>

      {/* Anchored Bottom-right Conversational Chat Drawer */}
      <AnimatePresence>
        {isOpen && (
          <motion.section
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            data-testid="conversational-ai-panel"
            role="dialog"
            aria-modal="false"
            aria-labelledby="assistant-modal-title"
            className="fixed bottom-20 left-4 right-4 z-50 flex h-[min(540px,calc(100vh-7rem))] flex-col overflow-hidden rounded-2xl border border-[#D6E0F5] bg-white shadow-[0_24px_60px_rgba(7,28,86,0.35)] sm:left-auto sm:right-5 sm:w-[400px] dark:border-[#1D367A] dark:bg-[#1E40AF]"
          >
            {/* Header */}
            <div className="flex items-center justify-between bg-[#1E40AF] px-4 py-3.5 text-white border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-[#34F59D] ring-1 ring-white/15">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </div>
                <h2
                  id="assistant-modal-title"
                  className="font-display text-sm font-bold text-white"
                >
                  IA · Salvador
                </h2>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleResetChat}
                  aria-label="Nova conversa"
                  title="Nova conversa"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#CBD7F6] transition-colors hover:bg-white/15 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceSpeakEnabled((v) => !v)}
                  aria-pressed={voiceSpeakEnabled}
                  aria-label={voiceSpeakEnabled ? 'Desativar voz' : 'Ativar voz'}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                    voiceSpeakEnabled
                      ? 'bg-[#22C55E] text-[#1E40AF]'
                      : 'text-[#CBD7F6] hover:bg-white/15 hover:text-white'
                  }`}
                >
                  {voiceSpeakEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar IA"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#CBD7F6] transition-colors hover:bg-white/15 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Compact Reference Bairro & GPS Strip */}
            <div className="flex items-center justify-between gap-2 border-b border-[#D6E0F5] bg-[#EFF3FA] px-3.5 py-2 text-xs dark:border-[#1D367A] dark:bg-[#1E40AF]">
              <div className="flex min-w-0 items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#1E40AF] dark:text-[#34F59D]" aria-hidden="true" />
                <select
                  value={activeBairro}
                  onChange={(e) => {
                    setCenterBairro(e.target.value);
                    setHasManualBairro(true);
                    setUseGps(false);
                  }}
                  aria-label="Bairro de referência"
                  className="max-w-[190px] truncate rounded-full border border-[#D6E0F5] bg-white px-2.5 py-1 text-xs font-medium text-[#1E40AF] focus:border-[#1E40AF] focus:outline-none dark:border-[#24418F] dark:bg-[#1E40AF] dark:text-white"
                >
                  {SALVADOR_NEIGHBORHOODS.map((n) => (
                    <option key={n.slug} value={n.nome}>
                      {n.nome}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleRequestGps}
                disabled={gpsBusy}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  useGps
                    ? 'border-[#22C55E] bg-[#E8FAEF] text-[#1E40AF] dark:border-[#34F59D] dark:bg-[#22C55E]/20 dark:text-[#34F59D]'
                    : 'border-[#D6E0F5] bg-white text-[#1E40AF] hover:bg-[#E3EBF9] dark:border-[#24418F] dark:bg-[#1E40AF] dark:text-[#E8EEFA]'
                }`}
              >
                {gpsBusy ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                ) : (
                  <Navigation className="h-3 w-3" aria-hidden="true" />
                )}
                {useGps ? 'GPS ativo' : 'Meu GPS'}
              </button>
            </div>

            {/* Conversation History */}
            <div className="flex-1 space-y-2.5 overflow-y-auto bg-gradient-to-b from-white to-[#F5F8FD] p-3.5 dark:bg-none dark:bg-[#1E40AF]">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed sm:text-sm ${
                      msg.role === 'user'
                        ? 'bg-[#1E40AF] text-white dark:bg-[#22C55E] dark:text-[#1E40AF]'
                        : 'border border-[#D6E0F5] bg-white text-slate-800 shadow-xs dark:border-[#1D367A] dark:bg-[#1E40AF] dark:text-[#E8EEFA]'
                    }`}
                  >
                    <p>{msg.text}</p>
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="inline-flex items-center gap-2 rounded-2xl border border-[#D6E0F5] bg-white px-3.5 py-2 text-xs text-[#1E40AF] dark:border-[#1D367A] dark:bg-[#1E40AF] dark:text-[#E8EEFA]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#16A34A] dark:text-[#34F59D]" aria-hidden="true" />
                    Consultando...
                  </div>
                </div>
              )}

              {error && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                  {error}
                </p>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick Prompts & Input */}
            <div className="space-y-2.5 border-t border-[#D6E0F5] bg-white p-3 dark:border-[#1D367A] dark:bg-[#1E40AF]">
              <div className="flex flex-wrap gap-1.5">
                {suggestedQuestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendQuestion(q)}
                    disabled={loading}
                    className="rounded-full border border-[#D6E0F5] bg-[#EFF3FA] px-2.5 py-1 text-[11px] font-medium text-[#1E40AF] transition-colors hover:bg-[#E3EBF9] disabled:opacity-50 dark:border-[#24418F] dark:bg-[#1E40AF] dark:text-[#E8EEFA]"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendQuestion(question);
                }}
                className="flex items-center gap-1.5"
              >
                <button
                  type="button"
                  onClick={handleToggleVoiceInput}
                  aria-pressed={listening}
                  aria-label={listening ? 'Parar gravação' : 'Perguntar por voz'}
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    listening
                      ? 'border-rose-500 bg-rose-600 text-white animate-pulse'
                      : 'border-[#D6E0F5] bg-[#EFF3FA] text-[#1E40AF] hover:bg-[#E3EBF9] dark:border-[#24418F] dark:bg-[#1E40AF] dark:text-[#E8EEFA]'
                  }`}
                >
                  {listening ? (
                    <MicOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Mic className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>

                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={listening ? 'Ouvindo...' : 'Pergunte sobre um bairro...'}
                  aria-label="Pergunta para a IA conversacional"
                  className="min-w-0 flex-1 rounded-full border border-[#D6E0F5] bg-[#EFF3FA] px-3.5 py-2 text-xs text-[#1E40AF] placeholder:text-slate-400 focus:border-[#1E40AF] focus:bg-white focus:outline-none sm:text-sm dark:border-[#24418F] dark:bg-[#1E40AF] dark:text-white"
                />

                <button
                  type="submit"
                  disabled={loading || question.trim().length < 3}
                  aria-label="Enviar mensagem"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1E40AF] text-white transition-colors hover:bg-[#0C2978] disabled:opacity-50 dark:bg-[#22C55E] dark:text-[#1E40AF] dark:hover:bg-[#1EB354]"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
