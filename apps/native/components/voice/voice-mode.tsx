/**
 * Voice Mode Component
 * 
 * Full-screen voice conversation interface with the Gemini Live API.
 * Uses gold theme colors and animated visualizer.
 */

import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Mic, MicOff, Phone, Volume2, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  SlideInUp,
  SlideOutDown,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { COLORS } from "../../lib/colors";
import { VoiceSessionState } from "../../lib/voice/gemini-live";
import { getAlfredVoicePrompt, useVoiceSession } from "../../lib/voice";
import { VoiceVisualizer } from "./voice-visualizer";

interface VoiceModeProps {
  visible: boolean;
  onClose: () => void;
  coachName: string;
  coachDescription: string;
  userName?: string;
}

const STATE_LABELS: Record<VoiceSessionState, string> = {
  idle: "Ready to connect",
  connecting: "Connecting...",
  connected: "Muted",
  listening: "Listening...",
  processing: "Thinking...",
  speaking: "Speaking...",
  error: "Connection error",
  disconnected: "Disconnected",
};

export function VoiceMode({
  visible,
  onClose,
  coachName,
  coachDescription,
  userName,
}: VoiceModeProps) {
  const insets = useSafeAreaInsets();
  const [showHint, setShowHint] = useState(true);
  const hasConnectedRef = useRef(false);

  // Memoize system prompt to prevent unnecessary re-renders
  const systemPrompt = useMemo(
    () => getAlfredVoicePrompt(coachName, coachDescription, userName),
    [coachName, coachDescription, userName]
  );

  // Memoize error handler
  const handleError = useCallback((error: Error) => {
    console.error("[VoiceMode] Error:", error);
  }, []);

  const {
    state,
    audioLevel,
    isConnected,
    isListening,
    isMuted,
    speakerMode,
    connect,
    disconnect,
    toggleMute,
    toggleSpeakerMode,
  } = useVoiceSession({
    systemPrompt,
    voiceName: "Charon", // Deeper, more mature voice for Alfred-like persona
    onError: handleError,
  });

  // Auto-connect when modal opens (only once)
  useEffect(() => {
    if (visible && !hasConnectedRef.current) {
      console.log("[VoiceMode] Modal visible, connecting...");
      hasConnectedRef.current = true;
      connect();
    } else if (!visible && hasConnectedRef.current) {
      console.log("[VoiceMode] Modal hidden, disconnecting...");
      hasConnectedRef.current = false;
      disconnect();
    }
  }, [visible, connect, disconnect]);

  // Handle mute toggle
  const handleMicPress = useCallback(() => {
    setShowHint(false);
    toggleMute();
  }, [toggleMute]);

  // Handle close
  const handleClose = useCallback(async () => {
    await disconnect();
    onClose();
  }, [disconnect, onClose]);

  // Get state color
  const getStateColor = () => {
    switch (state) {
      case "error":
        return COLORS.error;
      case "listening":
        return COLORS.goldLight;
      case "speaking":
        return COLORS.gold;
      default:
        return COLORS.textSecondary;
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="none"
      transparent
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <Animated.View
        entering={FadeIn.duration(300)}
        exiting={FadeOut.duration(300)}
        style={styles.container}
      >
        <BlurView intensity={40} style={styles.blur} tint="dark" />
        
        <LinearGradient
          colors={["rgba(212, 175, 55, 0.15)", "rgba(5, 5, 5, 0.95)", COLORS.background]}
          locations={[0, 0.5, 1]}
          style={styles.gradient}
        />

        <Animated.View
          entering={SlideInUp.duration(400).springify()}
          exiting={SlideOutDown.duration(300)}
          style={[styles.content, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }]}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Text style={styles.coachName}>{coachName}</Text>
              <Text style={styles.voiceLabel}>Voice Mode</Text>
            </View>
            <Pressable onPress={handleClose} style={styles.closeButton}>
              <X size={24} color={COLORS.text} />
            </Pressable>
          </View>

          {/* Main visualizer area */}
          <View style={styles.visualizerContainer}>
            <VoiceVisualizer
              state={state}
              audioLevel={audioLevel}
              size={240}
            />
          </View>

          {/* State indicator */}
          <View style={styles.stateContainer}>
            <Text style={[styles.stateText, { color: getStateColor() }]}>
              {isMuted ? "Muted" : STATE_LABELS[state]}
            </Text>
            {showHint && isConnected && isListening && (
              <Text style={styles.hintText}>
                Just start talking - I'm listening
              </Text>
            )}
            {isMuted && (
              <Text style={styles.hintText}>
                Tap the microphone to unmute
              </Text>
            )}
          </View>

          {/* Controls */}
          <View style={styles.controls}>
            {/* Speaker toggle button */}
            <Pressable
              onPress={toggleSpeakerMode}
              style={({ pressed }) => [
                styles.speakerButton,
                speakerMode && styles.speakerButtonActive,
                pressed && styles.speakerButtonPressed,
              ]}
            >
              <Volume2 size={24} color={speakerMode ? COLORS.background : COLORS.text} />
            </Pressable>

            {/* Main mic button - mute/unmute toggle */}
            <Pressable
              onPress={handleMicPress}
              disabled={!isConnected && state !== "idle"}
              style={({ pressed }) => [
                styles.micButton,
                isMuted && styles.micButtonMuted,
                pressed && styles.micButtonPressed,
                (!isConnected && state !== "idle") && styles.micButtonDisabled,
              ]}
            >
              {isMuted ? (
                <MicOff size={32} color={COLORS.text} />
              ) : (
                <Mic size={32} color={COLORS.background} />
              )}
            </Pressable>

            {/* End call button */}
            <Pressable
              onPress={handleClose}
              style={({ pressed }) => [
                styles.endButton,
                pressed && styles.endButtonPressed,
              ]}
            >
              <Phone size={24} color={COLORS.text} style={{ transform: [{ rotate: "135deg" }] }} />
            </Pressable>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  blur: {
    ...StyleSheet.absoluteFillObject,
  },
  gradient: {
    ...StyleSheet.absoluteFillObject,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  headerLeft: {
    flex: 1,
  },
  coachName: {
    fontSize: 28,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 4,
  },
  voiceLabel: {
    fontSize: 14,
    color: COLORS.gold,
    fontWeight: "500",
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  visualizerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  stateContainer: {
    alignItems: "center",
    marginBottom: 40,
    minHeight: 60,
  },
  stateText: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 8,
  },
  hintText: {
    fontSize: 14,
    color: COLORS.muted,
    textAlign: "center",
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 24,
    marginBottom: 20,
  },
  micButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: COLORS.gold,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  micButtonActive: {
    backgroundColor: COLORS.error,
    shadowColor: COLORS.error,
  },
  micButtonMuted: {
    backgroundColor: COLORS.mutedDark,
    shadowColor: COLORS.mutedDark,
    shadowOpacity: 0.1,
  },
  micButtonPressed: {
    transform: [{ scale: 0.95 }],
    opacity: 0.9,
  },
  micButtonDisabled: {
    backgroundColor: COLORS.mutedDark,
    shadowOpacity: 0,
  },
  endButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "rgba(239, 68, 68, 0.2)",
    borderWidth: 1,
    borderColor: COLORS.error,
    alignItems: "center",
    justifyContent: "center",
  },
  endButtonPressed: {
    backgroundColor: COLORS.error,
    transform: [{ scale: 0.95 }],
  },
  speakerButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderWidth: 1,
    borderColor: COLORS.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  speakerButtonActive: {
    backgroundColor: COLORS.gold,
    borderColor: COLORS.gold,
  },
  speakerButtonPressed: {
    transform: [{ scale: 0.95 }],
    opacity: 0.9,
  },
});
