/**
 * Voice Module Exports
 * 
 * Provides voice conversation capabilities using Gemini Live API
 */

export {
  GeminiLiveSession,
  createGeminiLiveSession,
  type VoiceSessionState,
  type VoiceSessionConfig,
} from "./gemini-live";

export {
  useVoiceSession,
  getAlfredVoicePrompt,
  type UseVoiceSessionOptions,
  type UseVoiceSessionReturn,
} from "./use-voice-session";
