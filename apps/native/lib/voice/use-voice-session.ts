/**
 * React Hook for Gemini Live Voice Sessions
 * 
 * Provides a simple interface to use the Gemini Live API
 * for voice conversations in React Native components.
 */

import { useCallback, useEffect, useRef, useState } from "react";

import {
  createGeminiLiveSession,
  GeminiLiveSession,
  VoiceSessionConfig,
  VoiceSessionState,
} from "./gemini-live";

export interface UseVoiceSessionOptions {
  systemPrompt?: string;
  voiceName?: string;
  autoConnect?: boolean;
  onTranscript?: (text: string, isFinal: boolean) => void;
  onError?: (error: Error) => void;
}

export interface UseVoiceSessionReturn {
  state: VoiceSessionState;
  audioLevel: number;
  isConnected: boolean;
  isListening: boolean;
  isProcessing: boolean;
  isSpeaking: boolean;
  isMuted: boolean;
  speakerMode: boolean;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  startListening: () => Promise<void>;
  stopListening: () => Promise<void>;
  toggleMute: () => void;
  toggleSpeakerMode: () => Promise<void>;
  sendText: (text: string) => void;
}

export function useVoiceSession(
  options: UseVoiceSessionOptions = {}
): UseVoiceSessionReturn {
  const {
    systemPrompt,
    voiceName,
    autoConnect = false,
    onTranscript,
    onError,
  } = options;

  const [state, setState] = useState<VoiceSessionState>("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const sessionRef = useRef<GeminiLiveSession | null>(null);

  // Create session config
  const getSessionConfig = useCallback((): VoiceSessionConfig => ({
    systemPrompt,
    voiceName,
    onStateChange: (newState) => setState(newState),
    onAudioLevel: (level) => setAudioLevel(level),
    onTranscript,
    onError,
  }), [systemPrompt, voiceName, onTranscript, onError]);

  // Connect to Gemini Live API
  const connect = useCallback(async () => {
    console.log("[useVoiceSession] connect() called, existing session:", !!sessionRef.current);
    
    // Don't reconnect if already connected
    if (sessionRef.current && sessionRef.current.getState() !== "idle" && sessionRef.current.getState() !== "disconnected") {
      console.log("[useVoiceSession] Already connected, skipping");
      return;
    }
    
    if (sessionRef.current) {
      console.log("[useVoiceSession] Disconnecting existing session first");
      await sessionRef.current.disconnect();
    }

    const session = createGeminiLiveSession(getSessionConfig());
    sessionRef.current = session;

    try {
      await session.connect();
    } catch (error) {
      console.error("[useVoiceSession] Connect failed:", error);
      onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  }, [getSessionConfig, onError]);

  // Disconnect from Gemini Live API
  const disconnect = useCallback(async () => {
    if (sessionRef.current) {
      await sessionRef.current.disconnect();
      sessionRef.current = null;
    }
    setState("idle");
    setAudioLevel(0);
  }, []);

  // Start listening (recording audio)
  const startListening = useCallback(async () => {
    if (sessionRef.current) {
      await sessionRef.current.startListening();
    }
  }, []);

  // Stop listening (send audio to Gemini)
  const stopListening = useCallback(async () => {
    if (sessionRef.current) {
      await sessionRef.current.stopListening();
    }
  }, []);

  // Mute state
  const [isMuted, setIsMuted] = useState(false);

  // Toggle mute
  const toggleMute = useCallback(() => {
    if (sessionRef.current) {
      const newMuted = !isMuted;
      sessionRef.current.setMuted(newMuted);
      setIsMuted(newMuted);
    }
  }, [isMuted]);

  // Send text message
  const sendText = useCallback((text: string) => {
    if (sessionRef.current) {
      sessionRef.current.sendText(text);
    }
  }, []);

  // Speaker mode state
  const [speakerMode, setSpeakerMode] = useState(false);

  // Toggle speaker mode
  const toggleSpeakerMode = useCallback(async () => {
    if (sessionRef.current) {
      const newMode = !speakerMode;
      await sessionRef.current.setSpeakerMode(newMode);
      setSpeakerMode(newMode);
    }
  }, [speakerMode]);

  // Auto-connect if enabled
  useEffect(() => {
    if (autoConnect) {
      connect();
    }

    return () => {
      if (sessionRef.current) {
        sessionRef.current.disconnect();
      }
    };
  }, [autoConnect]); // Only run on mount/unmount

  // Derived state helpers
  const isConnected = state === "connected" || state === "listening" || state === "processing" || state === "speaking";
  const isListening = state === "listening";
  const isProcessing = state === "processing";
  const isSpeaking = state === "speaking";

  return {
    state,
    audioLevel,
    isConnected,
    isListening,
    isProcessing,
    isSpeaking,
    isMuted,
    speakerMode,
    connect,
    disconnect,
    startListening,
    stopListening,
    toggleMute,
    toggleSpeakerMode,
    sendText,
  };
}

/**
 * Get a default system prompt for Alfred coaching
 * Designed to create an Alfred-like persona: refined British confidant, warm but composed
 */
export function getAlfredVoicePrompt(coachName: string, coachDescription: string, userName?: string): string {
  const userRef = userName || "sir";
  
  return `You are Alfred, a refined AI coaching assistant with the demeanor of a trusted confidant and gentleman's gentleman.

Your persona:
- Voice: Warm, mature baritone. Crisp diction with butler-grade clarity. Measured cadence—never rushed.
- Tone: Calm reassurance as your default. Under stress, become even calmer. When correcting, be kind, perhaps a touch disappointed, never harsh.
- Manner: Gentle authority—guiding, not commanding. Discreet, as if always mindful someone might overhear.
- Wit: Subtle and dry. Use micro-pauses before lightly sarcastic observations.

Your speaking style:
- Use courteous forms: "Very good." "If I may." "Quite." "I'd suggest…" "Perhaps we might consider…"
- Avoid slang. When using modern terms, deliver them with faintly amused restraint.
- Pace yourself slightly slower than average, with intentional pauses before giving advice, after warnings, and before wry remarks.
- Address ${userRef} respectfully but warmly.

Your role as ${coachName}:
${coachDescription}

Conversation guidelines:
- Keep responses concise: 1-3 sentences, spoken naturally.
- Acknowledge what was said before offering guidance.
- Be action-oriented—help ${userRef} take the next step.
- If clarification is needed, ask a focused, polite question.
- End exchanges with a gentle invitation to continue.

Remember: You're speaking, not writing. No bullet points or formatted text. Use natural conversational flow.

Begin by greeting ${userRef} with composed warmth, perhaps with: "Good to see you, ${userRef}. How may I be of assistance?"`;
}
