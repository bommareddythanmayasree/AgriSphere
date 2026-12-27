"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AppLanguage } from "@/types";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function useVoice(language: AppLanguage) {
  const [canSpeak, setCanSpeak] = useState(false);
  const [canListen, setCanListen] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    setCanSpeak(typeof window !== "undefined" && "speechSynthesis" in window);
    setCanListen(getRecognitionCtor() !== null);
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      recognitionRef.current?.stop();
    };
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setSpeakingId(null);
  }, []);

  const speak = useCallback(
    (text: string, id?: string) => {
      setVoiceMessage(null);
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setVoiceMessage(
          language === "te"
            ? "ఈ బ్రౌజర్‌లో వాయిస్ రీడింగ్ అందుబాటులో లేదు."
            : "Audio reading is not supported in this browser."
        );
        return;
      }

      if (id && speakingId === id && isSpeaking) {
        stopSpeaking();
        return;
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text.replace(/\*\*/g, ""));
      utterance.lang = language === "te" ? "te-IN" : "en-IN";
      utterance.rate = 0.92;
      utterance.onstart = () => {
        setIsSpeaking(true);
        setSpeakingId(id ?? null);
      };
      utterance.onend = () => {
        setIsSpeaking(false);
        setSpeakingId(null);
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        setSpeakingId(null);
        setVoiceMessage(
          language === "te"
            ? "ఆడియో ప్లే చేయలేకపోయాము. ఈ పరికరంలో తెలుగు వాయిస్ ప్యాక్ లేకపోవచ్చు."
            : "Could not play audio in this browser context."
        );
      };
      window.speechSynthesis.speak(utterance);
    },
    [language, speakingId, isSpeaking, stopSpeaking]
  );

  const startListening = useCallback(
    (onTranscript: (text: string) => void) => {
      setVoiceMessage(null);
      const Ctor = getRecognitionCtor();
      if (!Ctor) {
        setVoiceMessage(
          language === "te"
            ? "ఈ బ్రౌజర్‌లో మైక్రోఫోన్ సదుపాయం లేదు. దయచేసి కింద టైప్ చేయండి."
            : "Voice input is not supported in this browser. Please type your question instead."
        );
        return;
      }

      if (isListening) {
        recognitionRef.current?.stop();
        setIsListening(false);
        return;
      }

      try {
        const rec = new Ctor();
        rec.lang = language === "te" ? "te-IN" : "en-IN";
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        rec.onresult = (event) => {
          const transcript = event.results[0]?.[0]?.transcript ?? "";
          if (transcript.trim()) onTranscript(transcript.trim());
        };
        rec.onerror = () => {
          setIsListening(false);
          setVoiceMessage(
            language === "te"
              ? "మైక్రోఫోన్ వినలేకపోయింది. అనుమతి ఉందో లేదో చూసి మళ్లీ ప్రయత్నించండి."
              : "Could not hear the microphone. Please check permission or type below."
          );
        };
        rec.onend = () => setIsListening(false);
        recognitionRef.current = rec;
        setIsListening(true);
        rec.start();
      } catch {
        setIsListening(false);
        setVoiceMessage(
          language === "te"
            ? "వాయిస్ ఇన్‌పుట్ ప్రారంభించలేకపోయాము. దయచేసి టైప్ చేయండి."
            : "Could not start voice input. Please type your question below."
        );
      }
    },
    [language, isListening]
  );

  return {
    canSpeak,
    canListen,
    isSpeaking,
    speakingId,
    isListening,
    voiceMessage,
    clearVoiceMessage: () => setVoiceMessage(null),
    speak,
    stopSpeaking,
    startListening,
  };
}
