/**
 * Gemini Live API Session Wrapper
 * 
 * This module provides a wrapper around Google's Gemini Live API for
 * real-time voice conversations. It handles:
 * - WebSocket connection to Gemini Live API
 * - Audio streaming (send/receive)
 * - Session management
 * - Error handling and reconnection
 */

import { Audio, InterruptionModeAndroid, InterruptionModeIOS } from "expo-av";
import Constants from "expo-constants";

// Get API key from environment
const GEMINI_API_KEY = Constants.expoConfig?.extra?.EXPO_PUBLIC_GEMINI_API_KEY || 
  process.env.EXPO_PUBLIC_GEMINI_API_KEY;

// Gemini Live API WebSocket URL
const GEMINI_LIVE_WS_URL = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent";

export type VoiceSessionState = 
  | "idle"
  | "connecting"
  | "connected"
  | "listening"
  | "processing"
  | "speaking"
  | "error"
  | "disconnected";

export interface VoiceSessionConfig {
  systemPrompt?: string;
  voiceName?: string;
  onStateChange?: (state: VoiceSessionState) => void;
  onTranscript?: (text: string, isFinal: boolean) => void;
  onAudioResponse?: (audioData: ArrayBuffer) => void;
  onError?: (error: Error) => void;
  onAudioLevel?: (level: number) => void;
}

export interface GeminiLiveMessage {
  setup?: {
    model: string;
    generationConfig?: {
      responseModalities: string[];
      speechConfig?: {
        voiceConfig?: {
          prebuiltVoiceConfig?: {
            voiceName: string;
          };
        };
      };
    };
    systemInstruction?: {
      parts: { text: string }[];
    };
  };
  clientContent?: {
    turns: {
      role: string;
      parts: { text?: string; inlineData?: { mimeType: string; data: string } }[];
    }[];
    turnComplete: boolean;
  };
  realtimeInput?: {
    mediaChunks?: { mimeType: string; data: string }[];
    audioStreamEnd?: boolean;
  };
}

export class GeminiLiveSession {
  private ws: WebSocket | null = null;
  private recording: Audio.Recording | null = null;
  private sound: Audio.Sound | null = null;
  private state: VoiceSessionState = "idle";
  private config: VoiceSessionConfig;
  
  // Audio buffering for smooth playback
  private audioBuffer: Uint8Array[] = [];
  private audioSampleRate: number = 24000;
  private isPlayingAudio = false;
  private isTurnComplete = false;
  private playbackTimeoutId: ReturnType<typeof setTimeout> | null = null;
  
  // Speaker mode
  private speakerMode = false;
  
  // Voice Activity Detection (VAD) - disabled for now, using timer
  private isMuted = false;
  private recordingTimeout: ReturnType<typeof setTimeout> | null = null;
  private recordingDuration = 3000; // Record for 3 seconds then send
  private lastAudioLevel = 0;
  
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 3;

  constructor(config: VoiceSessionConfig = {}) {
    this.config = config;
  }

  private setState(newState: VoiceSessionState) {
    this.state = newState;
    this.config.onStateChange?.(newState);
  }

  getState(): VoiceSessionState {
    return this.state;
  }

  /**
   * Connect to Gemini Live API
   */
  async connect(): Promise<void> {
    if (!GEMINI_API_KEY) {
      throw new Error("Gemini API key not configured. Please set EXPO_PUBLIC_GEMINI_API_KEY in your .env file.");
    }

    this.setState("connecting");

    try {
      // Request audio permissions
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== "granted") {
        throw new Error("Audio recording permission not granted");
      }

      // Configure audio mode for recording and playback
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        interruptionModeIOS: InterruptionModeIOS.DuckOthers,
        shouldDuckAndroid: true,
        interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
        playThroughEarpieceAndroid: !this.speakerMode,
      });

      // Connect to WebSocket
      const wsUrl = `${GEMINI_LIVE_WS_URL}?key=${GEMINI_API_KEY}`;
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        console.log("[GeminiLive] WebSocket connected");
        this.sendSetupMessage();
        this.setState("connected");
        this.reconnectAttempts = 0;
      };

      this.ws.onmessage = (event) => {
        this.handleMessage(event);
      };

      this.ws.onerror = (error) => {
        console.error("[GeminiLive] WebSocket error:", error);
        this.config.onError?.(new Error("WebSocket connection error"));
        this.setState("error");
      };

      this.ws.onclose = (event) => {
        console.log("[GeminiLive] WebSocket closed:", event.code, event.reason);
        if (this.state !== "disconnected") {
          this.handleDisconnect();
        }
      };

    } catch (error) {
      console.error("[GeminiLive] Connection error:", error);
      this.setState("error");
      this.config.onError?.(error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }

  /**
   * Send initial setup message to configure the session
   */
  private sendSetupMessage() {
    const setupMessage = {
      setup: {
        model: "models/gemini-2.0-flash-exp",
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: this.config.voiceName || "Puck",
              },
            },
          },
        },
        systemInstruction: this.config.systemPrompt ? {
          parts: [{ text: this.config.systemPrompt }],
        } : undefined,
      },
    };

    this.send(setupMessage as GeminiLiveMessage);
  }

  /**
   * Send a message through the WebSocket
   */
  private send(message: GeminiLiveMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      console.warn("[GeminiLive] Cannot send message, WebSocket not open");
    }
  }

  /**
   * Handle incoming WebSocket messages
   */
  private async handleMessage(event: MessageEvent) {
    try {
      let data: string;
      
      // Handle different data types (string, Blob, ArrayBuffer)
      if (typeof event.data === "string") {
        data = event.data;
      } else if (event.data instanceof Blob) {
        data = await event.data.text();
      } else if (event.data instanceof ArrayBuffer) {
        const decoder = new TextDecoder();
        data = decoder.decode(event.data);
      } else {
        console.warn("[GeminiLive] Unknown message data type:", typeof event.data);
        return;
      }

      const message = JSON.parse(data);
      
      // Log all incoming messages for debugging
      console.log("[GeminiLive] Received message:", JSON.stringify(message).substring(0, 200));
      
      // Handle different message types
      if (message.serverContent) {
        const serverContent = message.serverContent;
        console.log("[GeminiLive] serverContent received, modelTurn:", !!serverContent.modelTurn, "turnComplete:", serverContent.turnComplete);
        
        // Handle model turn (audio response)
        if (serverContent.modelTurn?.parts) {
          for (const part of serverContent.modelTurn.parts) {
            if (part.inlineData?.mimeType?.startsWith("audio/")) {
              console.log("[GeminiLive] Received audio chunk, mimeType:", part.inlineData.mimeType);
              // Decode base64 audio data
              const audioData = this.base64ToArrayBuffer(part.inlineData.data);
              // Parse sample rate from MIME type if available (e.g., "audio/pcm;rate=24000")
              const mimeType = part.inlineData.mimeType;
              const sampleRateMatch = mimeType.match(/rate=(\d+)/);
              const sampleRate = sampleRateMatch ? parseInt(sampleRateMatch[1], 10) : 24000;
              this.bufferAudio(audioData, sampleRate);
            }
            if (part.text) {
              // Text transcript from the model
              console.log("[GeminiLive] Received text:", part.text);
              this.config.onTranscript?.(part.text, true);
            }
          }
        }

        // Handle turn completion - flush buffer and play
        if (serverContent.turnComplete) {
          console.log("[GeminiLive] Turn complete received");
          this.isTurnComplete = true;
          this.flushAndPlayAudio();
        }
      }

      // Handle tool calls if needed in the future
      if (message.toolCall) {
        console.log("[GeminiLive] Tool call received:", message.toolCall);
      }

      // Handle setup complete
      if (message.setupComplete) {
        console.log("[GeminiLive] Setup complete");
        this.setState("connected");
        
        // Auto-start listening if not muted
        if (!this.isMuted) {
          this.startListening();
        }
      }

    } catch (error) {
      console.error("[GeminiLive] Error parsing message:", error);
    }
  }

  /**
   * Start listening and recording audio
   */
  async startListening(): Promise<void> {
    // Prevent double-starting
    if (this.recording) {
      console.log("[GeminiLive] Already recording, skipping startListening");
      return;
    }
    
    const currentState = this.state;
    if (currentState !== "connected" && currentState !== "listening" && currentState !== "speaking") {
      console.warn("[GeminiLive] Cannot start listening in state:", currentState);
      return;
    }

    console.log("[GeminiLive] startListening called from state:", currentState);

    // Clear any existing recording timeout
    if (this.recordingTimeout) {
      clearTimeout(this.recordingTimeout);
      this.recordingTimeout = null;
    }

    this.setState("listening");

    try {
      // Create new recording
      const recordingOptions: Audio.RecordingOptions = {
        isMeteringEnabled: true,
        android: {
          extension: ".wav",
          outputFormat: Audio.AndroidOutputFormat.DEFAULT,
          audioEncoder: Audio.AndroidAudioEncoder.DEFAULT,
          sampleRate: 16000,
          numberOfChannels: 1,
          bitRate: 256000,
        },
        ios: {
          extension: ".wav",
          outputFormat: Audio.IOSOutputFormat.LINEARPCM,
          audioQuality: Audio.IOSAudioQuality.HIGH,
          sampleRate: 16000,
          numberOfChannels: 1,
          bitRate: 256000,
          linearPCMBitDepth: 16,
          linearPCMIsBigEndian: false,
          linearPCMIsFloat: false,
        },
        web: {
          mimeType: "audio/webm",
          bitsPerSecond: 128000,
        },
      };

      // Create recording instance first
      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(recordingOptions);
      
      // Set up status updates
      recording.setOnRecordingStatusUpdate((status) => this.handleRecordingStatus(status));
      recording.setProgressUpdateInterval(100);
      
      // Start recording
      await recording.startAsync();
      
      this.recording = recording;
      console.log("[GeminiLive] Recording started");
      
      // Verify recording is working
      const status = await recording.getStatusAsync();
      console.log("[GeminiLive] Recording status after start:", status.isRecording, "canRecord:", status.canRecord);
      
      // Set timer to automatically send after recordingDuration
      this.recordingTimeout = setTimeout(() => {
        console.log("[GeminiLive] Recording timer finished, sending audio");
        this.recordingTimeout = null;
        this.stopListeningAndSend();
      }, this.recordingDuration);

    } catch (error) {
      console.error("[GeminiLive] Error starting recording:", error);
      this.setState("error");
      this.config.onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  }

  /**
   * Handle recording status updates
   */
  private handleRecordingStatus(status: Audio.RecordingStatus) {
    // Only process if actually recording
    if (!status.isRecording) {
      return;
    }
    
    if (status.metering !== undefined) {
      // Normalize metering value (-160 to 0 dB) to 0-1
      const normalizedLevel = Math.max(0, Math.min(1, (status.metering + 60) / 60));
      this.lastAudioLevel = normalizedLevel;
      this.config.onAudioLevel?.(normalizedLevel);
      
      // Log audio levels occasionally for debugging
      if (Math.random() < 0.1) {
        console.log("[GeminiLive] Audio level:", normalizedLevel.toFixed(3), "metering:", status.metering?.toFixed(1));
      }
    }
  }

  /**
   * Stop listening and send audio, then restart listening
   */
  private async stopListeningAndSend() {
    if (!this.recording) {
      return;
    }

    this.setState("processing");

    try {
      await this.recording.stopAndUnloadAsync();
      const uri = this.recording.getURI();
      this.recording = null;

      if (uri) {
        await this.sendAudioFile(uri);
      }

      // Restart listening automatically after sending (if not muted)
      // We'll restart after the AI responds (in handlePlaybackComplete)
    } catch (error) {
      console.error("[GeminiLive] Error stopping recording:", error);
      this.setState("error");
      this.config.onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  }

  /**
   * Stop listening and send audio to Gemini
   */
  async stopListening(): Promise<void> {
    if (!this.recording) {
      return;
    }

    this.setState("processing");

    try {
      await this.recording.stopAndUnloadAsync();
      const uri = this.recording.getURI();
      this.recording = null;

      if (uri) {
        // Read the audio file and send to Gemini
        await this.sendAudioFile(uri);
      }

    } catch (error) {
      console.error("[GeminiLive] Error stopping recording:", error);
      this.setState("error");
      this.config.onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  }

  /**
   * Send recorded audio to Gemini
   */
  private async sendAudioFile(uri: string) {
    try {
      console.log("[GeminiLive] Sending audio file:", uri);
      
      // Read file as base64
      const response = await fetch(uri);
      const blob = await response.blob();
      console.log("[GeminiLive] Audio blob size:", blob.size, "bytes");
      
      // Convert blob to ArrayBuffer using FileReader (React Native compatible)
      const arrayBuffer = await this.blobToArrayBuffer(blob);
      const view = new DataView(arrayBuffer);
      
      // Verify RIFF/WAVE header
      const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
      const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
      console.log("[GeminiLive] File type:", riff, wave);
      
      // Parse WAV chunks to find fmt and data
      let offset = 12; // Start after RIFF header
      let sampleRate = 16000; // Default
      let numChannels = 1;
      let bitsPerSample = 16;
      let dataOffset = 0;
      let dataSize = 0;
      
      while (offset < arrayBuffer.byteLength - 8) {
        const chunkId = String.fromCharCode(
          view.getUint8(offset),
          view.getUint8(offset + 1),
          view.getUint8(offset + 2),
          view.getUint8(offset + 3)
        );
        const chunkSize = view.getUint32(offset + 4, true);
        
        if (chunkId === "fmt ") {
          numChannels = view.getUint16(offset + 10, true);
          sampleRate = view.getUint32(offset + 12, true);
          bitsPerSample = view.getUint16(offset + 22, true);
          console.log("[GeminiLive] Format:", { numChannels, sampleRate, bitsPerSample });
        } else if (chunkId === "data") {
          dataOffset = offset + 8;
          dataSize = chunkSize;
          break;
        }
        
        offset += 8 + chunkSize;
        if (chunkSize % 2 !== 0) offset += 1;
      }
      
      if (dataOffset === 0 || dataSize === 0) {
        throw new Error("Could not find data chunk in WAV file");
      }
      
      // Extract PCM data
      const pcmData = new Uint8Array(arrayBuffer.slice(dataOffset, dataOffset + dataSize));
      console.log("[GeminiLive] PCM data size:", pcmData.byteLength, "bytes");
      
      // Send audio in chunks - Gemini can handle faster than real-time
      const chunkSize = 6400; // 200ms of audio at 16kHz, 16-bit mono
      const chunkDurationMs = 20; // Send faster than real-time (20ms delay for 200ms of audio)
      const mimeType = `audio/pcm;rate=${sampleRate}`;
      
      console.log("[GeminiLive] Sending", Math.ceil(pcmData.byteLength / chunkSize), "chunks");
      
      // Send chunks with minimal delays
      const sendChunksWithDelay = async () => {
        for (let i = 0; i < pcmData.byteLength; i += chunkSize) {
          const chunk = pcmData.slice(i, Math.min(i + chunkSize, pcmData.byteLength));
          const chunkBuffer = new ArrayBuffer(chunk.byteLength);
          new Uint8Array(chunkBuffer).set(chunk);
          const base64Chunk = this.arrayBufferToBase64(chunkBuffer);
          
          const message = {
            realtimeInput: {
              mediaChunks: [
                {
                  mimeType,
                  data: base64Chunk,
                },
              ],
            },
          };
          
          this.send(message);
          
          // Small delay to avoid overwhelming the connection
          if (i + chunkSize < pcmData.byteLength) {
            await new Promise(resolve => setTimeout(resolve, chunkDurationMs));
          }
        }
        
        console.log("[GeminiLive] All audio chunks sent");
        
        // Send brief silence to trigger VAD end-of-speech detection
        const silenceDurationMs = 300;
        const silenceBytes = Math.floor(sampleRate * 2 * (silenceDurationMs / 1000));
        const silenceBuffer = new ArrayBuffer(silenceBytes);
        const silenceBase64 = this.arrayBufferToBase64(silenceBuffer);
        
        this.send({
          realtimeInput: {
            mediaChunks: [
              {
                mimeType,
                data: silenceBase64,
              },
            ],
          },
        });
        console.log("[GeminiLive] Sent silence to trigger VAD");
        
        this.setState("processing");
      };
      
      sendChunksWithDelay();

    } catch (error) {
      console.error("[GeminiLive] Error sending audio:", error);
      this.config.onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  }

  /**
   * Send a text message (for text input mode)
   */
  sendText(text: string) {
    const message: GeminiLiveMessage = {
      clientContent: {
        turns: [
          {
            role: "user",
            parts: [{ text }],
          },
        ],
        turnComplete: true,
      },
    };

    this.send(message);
    this.setState("processing");
  }

  /**
   * Buffer audio data for smooth playback
   */
  private bufferAudio(audioData: ArrayBuffer, sampleRate: number) {
    this.audioSampleRate = sampleRate;
    this.audioBuffer.push(new Uint8Array(audioData));
    this.setState("speaking");
    
    // Start playback timeout - if no more chunks come in 150ms, flush and play
    if (this.playbackTimeoutId) {
      clearTimeout(this.playbackTimeoutId);
    }
    this.playbackTimeoutId = setTimeout(() => {
      if (!this.isTurnComplete) {
        this.flushAndPlayAudio();
      }
    }, 150);
  }

  /**
   * Concatenate all buffered audio and play it
   */
  private async flushAndPlayAudio() {
    if (this.playbackTimeoutId) {
      clearTimeout(this.playbackTimeoutId);
      this.playbackTimeoutId = null;
    }

    if (this.audioBuffer.length === 0) {
      if (this.isTurnComplete) {
        this.isTurnComplete = false;
        this.setState("listening");
      }
      return;
    }

    if (this.isPlayingAudio) {
      // Already playing, will be called again when finished
      return;
    }

    this.isPlayingAudio = true;

    // Concatenate all buffered PCM data
    const totalLength = this.audioBuffer.reduce((sum, chunk) => sum + chunk.length, 0);
    const concatenatedPcm = new Uint8Array(totalLength);
    let offset = 0;
    for (const chunk of this.audioBuffer) {
      concatenatedPcm.set(chunk, offset);
      offset += chunk.length;
    }
    this.audioBuffer = [];
    const turnWasComplete = this.isTurnComplete;
    this.isTurnComplete = false;

    try {
      // Create WAV from concatenated PCM
      const wavData = this.createWavFromPcm(concatenatedPcm.buffer, this.audioSampleRate, 1, 16);
      const base64Audio = this.arrayBufferToBase64(wavData);
      const audioUri = `data:audio/wav;base64,${base64Audio}`;

      console.log("[GeminiLive] Playing audio, size:", totalLength, "bytes");

      // Unload previous sound
      if (this.sound) {
        await this.sound.unloadAsync();
        this.sound = null;
      }

      // Create and play new sound
      const { sound } = await Audio.Sound.createAsync(
        { uri: audioUri },
        { shouldPlay: true }
      );

      this.sound = sound;

      // Use getStatusAsync to poll for completion instead of callback
      // The callback approach is unreliable with data URIs
      const checkPlayback = async () => {
        try {
          if (!this.sound) {
            this.isPlayingAudio = false;
            this.handlePlaybackComplete();
            return;
          }
          
          const status = await this.sound.getStatusAsync();
          if (!status.isLoaded) {
            this.isPlayingAudio = false;
            this.handlePlaybackComplete();
            return;
          }
          
          if (status.didJustFinish || (status.durationMillis && status.positionMillis >= status.durationMillis)) {
            this.isPlayingAudio = false;
            this.handlePlaybackComplete();
            return;
          }
          
          // Check again in 100ms
          setTimeout(checkPlayback, 100);
        } catch (e) {
          console.error("[GeminiLive] Playback check error:", e);
          this.isPlayingAudio = false;
          this.handlePlaybackComplete();
        }
      };
      
      // Start checking after a short delay
      setTimeout(checkPlayback, 100);

    } catch (error) {
      console.error("[GeminiLive] Error playing audio:", error);
      this.isPlayingAudio = false;
      this.handlePlaybackComplete();
    }
  }

  /**
   * Handle when audio playback completes
   */
  private handlePlaybackComplete() {
    // Check if more audio came in while we were playing
    if (this.audioBuffer.length > 0 || this.isTurnComplete) {
      this.flushAndPlayAudio();
    } else {
      // Auto-restart listening if not muted
      if (!this.isMuted) {
        this.startListening();
      } else {
        this.setState("connected");
      }
    }
  }

  /**
   * Set mute state
   */
  setMuted(muted: boolean) {
    this.isMuted = muted;
    
    if (muted) {
      // Clear recording timeout
      if (this.recordingTimeout) {
        clearTimeout(this.recordingTimeout);
        this.recordingTimeout = null;
      }
      
      // Stop recording if currently listening
      if (this.recording && this.state === "listening") {
        this.recording.stopAndUnloadAsync().then(() => {
          this.recording = null;
          this.setState("connected");
        });
      }
    } else {
      // Start listening when unmuted
      if (this.state === "connected") {
        this.startListening();
      }
    }
  }

  /**
   * Get mute state
   */
  isMutedState(): boolean {
    return this.isMuted;
  }

  /**
   * Toggle speaker mode (speaker vs earpiece)
   */
  async setSpeakerMode(enabled: boolean): Promise<void> {
    this.speakerMode = enabled;
    
    // For iOS: we need to temporarily disable recording to switch audio route
    // For Android: playThroughEarpieceAndroid controls the output
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: !enabled, // Disable recording allows speaker on iOS
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      interruptionModeIOS: InterruptionModeIOS.DuckOthers,
      shouldDuckAndroid: true,
      interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
      playThroughEarpieceAndroid: !enabled,
    });
    
    // Re-enable recording if needed (after a brief delay for iOS)
    if (enabled) {
      setTimeout(async () => {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
          staysActiveInBackground: false,
          interruptionModeIOS: InterruptionModeIOS.DuckOthers,
          shouldDuckAndroid: true,
          interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
          playThroughEarpieceAndroid: !enabled,
        });
      }, 100);
    }
  }

  /**
   * Get current speaker mode
   */
  getSpeakerMode(): boolean {
    return this.speakerMode;
  }

  /**
   * Create a WAV file from raw PCM data
   */
  private createWavFromPcm(
    pcmData: ArrayBuffer,
    sampleRate: number,
    numChannels: number,
    bitsPerSample: number
  ): ArrayBuffer {
    const pcmBytes = new Uint8Array(pcmData);
    const wavHeaderSize = 44;
    const wavBuffer = new ArrayBuffer(wavHeaderSize + pcmBytes.length);
    const view = new DataView(wavBuffer);

    const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
    const blockAlign = numChannels * (bitsPerSample / 8);

    // RIFF header
    this.writeString(view, 0, "RIFF");
    view.setUint32(4, 36 + pcmBytes.length, true); // File size - 8
    this.writeString(view, 8, "WAVE");

    // fmt subchunk
    this.writeString(view, 12, "fmt ");
    view.setUint32(16, 16, true); // Subchunk1 size (16 for PCM)
    view.setUint16(20, 1, true); // Audio format (1 = PCM)
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);

    // data subchunk
    this.writeString(view, 36, "data");
    view.setUint32(40, pcmBytes.length, true);

    // Copy PCM data
    const wavBytes = new Uint8Array(wavBuffer);
    wavBytes.set(pcmBytes, wavHeaderSize);

    return wavBuffer;
  }

  /**
   * Write a string to a DataView
   */
  private writeString(view: DataView, offset: number, str: string) {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  }

  /**
   * Handle disconnection
   */
  private handleDisconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      console.log(`[GeminiLive] Attempting reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
      setTimeout(() => this.connect(), 1000 * this.reconnectAttempts);
    } else {
      this.setState("disconnected");
      this.config.onError?.(new Error("Connection lost and max reconnect attempts reached"));
    }
  }

  /**
   * Disconnect from Gemini Live API
   */
  async disconnect(): Promise<void> {
    this.setState("disconnected");

    // Stop recording
    if (this.recording) {
      try {
        await this.recording.stopAndUnloadAsync();
      } catch (e) {
        // Ignore errors during cleanup
      }
      this.recording = null;
    }

    // Stop playback
    if (this.sound) {
      try {
        await this.sound.unloadAsync();
      } catch (e) {
        // Ignore errors during cleanup
      }
      this.sound = null;
    }

    // Close WebSocket
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    // Clear audio buffer
    if (this.playbackTimeoutId) {
      clearTimeout(this.playbackTimeoutId);
      this.playbackTimeoutId = null;
    }
    this.audioBuffer = [];
    this.isPlayingAudio = false;
    this.isTurnComplete = false;
    
    // Clear recording timeout
    if (this.recordingTimeout) {
      clearTimeout(this.recordingTimeout);
      this.recordingTimeout = null;
    }
    this.isMuted = false;
  }

  // Utility functions
  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  private blobToArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(reader.result as ArrayBuffer);
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(blob);
    });
  }

  private blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = reader.result as string;
        // Remove the data URL prefix to get just the base64
        const base64 = dataUrl.split(",")[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
}

/**
 * Create a new Gemini Live session
 */
export function createGeminiLiveSession(config?: VoiceSessionConfig): GeminiLiveSession {
  return new GeminiLiveSession(config);
}
