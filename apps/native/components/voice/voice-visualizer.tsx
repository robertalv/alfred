/**
 * Voice Visualizer Component
 * 
 * Animated orb that responds to audio levels and voice session state.
 * Uses gold color theme for voice mode.
 */

import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { COLORS } from "../../lib/colors";
import type { VoiceSessionState } from "../../lib/voice/gemini-live";

interface VoiceVisualizerProps {
  state: VoiceSessionState;
  audioLevel: number;
  size?: number;
}

const SPRING_CONFIG = {
  damping: 15,
  stiffness: 150,
  mass: 1,
};

export function VoiceVisualizer({
  state,
  audioLevel,
  size = 200,
}: VoiceVisualizerProps) {
  // Animation values
  const pulseScale = useSharedValue(1);
  const breatheScale = useSharedValue(1);
  const ringOpacity = useSharedValue(0);
  const audioScale = useSharedValue(1);
  const glowOpacity = useSharedValue(0.5);

  // Normalize audio level with smoothing
  const smoothedAudioLevel = useDerivedValue(() => {
    return withSpring(audioLevel, { damping: 20, stiffness: 200 });
  }, [audioLevel]);

  // Update animations based on state
  useEffect(() => {
    switch (state) {
      case "connecting":
        // Pulsing animation while connecting
        pulseScale.value = withRepeat(
          withTiming(1.1, { duration: 800, easing: Easing.inOut(Easing.ease) }),
          -1,
          true
        );
        ringOpacity.value = withTiming(0.3, { duration: 300 });
        glowOpacity.value = withTiming(0.3, { duration: 300 });
        break;

      case "connected":
        // Subtle breathing animation when connected but idle
        pulseScale.value = withTiming(1, { duration: 200 });
        breatheScale.value = withRepeat(
          withTiming(1.03, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
          -1,
          true
        );
        ringOpacity.value = withTiming(0.2, { duration: 300 });
        glowOpacity.value = withTiming(0.5, { duration: 300 });
        break;

      case "listening":
        // Active listening - respond to audio
        pulseScale.value = withTiming(1, { duration: 200 });
        breatheScale.value = withTiming(1, { duration: 200 });
        ringOpacity.value = withTiming(0.6, { duration: 300 });
        glowOpacity.value = withTiming(0.8, { duration: 300 });
        break;

      case "processing":
        // Processing - subtle pulse
        pulseScale.value = withRepeat(
          withTiming(1.05, { duration: 600, easing: Easing.inOut(Easing.ease) }),
          -1,
          true
        );
        ringOpacity.value = withTiming(0.4, { duration: 300 });
        glowOpacity.value = withTiming(0.6, { duration: 300 });
        break;

      case "speaking":
        // Speaking - animated glow
        pulseScale.value = withTiming(1, { duration: 200 });
        ringOpacity.value = withRepeat(
          withTiming(0.8, { duration: 400, easing: Easing.inOut(Easing.ease) }),
          -1,
          true
        );
        glowOpacity.value = withRepeat(
          withTiming(1, { duration: 300, easing: Easing.inOut(Easing.ease) }),
          -1,
          true
        );
        break;

      case "error":
        // Error state - red tint handled in style
        pulseScale.value = withTiming(0.95, { duration: 200 });
        ringOpacity.value = withTiming(0.5, { duration: 200 });
        glowOpacity.value = withTiming(0.3, { duration: 200 });
        break;

      case "idle":
      case "disconnected":
      default:
        // Reset to idle
        pulseScale.value = withTiming(1, { duration: 300 });
        breatheScale.value = withTiming(1, { duration: 300 });
        ringOpacity.value = withTiming(0, { duration: 300 });
        glowOpacity.value = withTiming(0.3, { duration: 300 });
        break;
    }
  }, [state]);

  // Update audio-responsive scale when listening
  useEffect(() => {
    if (state === "listening") {
      audioScale.value = withSpring(1 + audioLevel * 0.3, SPRING_CONFIG);
    } else {
      audioScale.value = withSpring(1, SPRING_CONFIG);
    }
  }, [audioLevel, state]);

  // Core orb animated style
  const coreStyle = useAnimatedStyle(() => {
    const scale = pulseScale.value * breatheScale.value * audioScale.value;
    return {
      transform: [{ scale }],
    };
  });

  // Inner glow style
  const innerGlowStyle = useAnimatedStyle(() => {
    const scale = 1 + smoothedAudioLevel.value * 0.2;
    return {
      opacity: interpolate(smoothedAudioLevel.value, [0, 1], [0.3, 0.6]),
      transform: [{ scale }],
    };
  });

  // Outer ring style
  const outerRingStyle = useAnimatedStyle(() => {
    const scale = 1.2 + smoothedAudioLevel.value * 0.3;
    return {
      opacity: ringOpacity.value,
      transform: [{ scale }],
    };
  });

  // Glow effect style
  const glowStyle = useAnimatedStyle(() => {
    const scale = 1.4 + smoothedAudioLevel.value * 0.4;
    return {
      opacity: glowOpacity.value * 0.3,
      transform: [{ scale }],
    };
  });

  // Get color based on state
  const getStateColor = () => {
    if (state === "error") return COLORS.error;
    return COLORS.gold;
  };

  const stateColor = getStateColor();
  const coreSize = size * 0.5;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Outermost glow */}
      <Animated.View
        style={[
          styles.glow,
          glowStyle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: stateColor,
          },
        ]}
      />

      {/* Outer ring */}
      <Animated.View
        style={[
          styles.outerRing,
          outerRingStyle,
          {
            width: size * 0.8,
            height: size * 0.8,
            borderRadius: (size * 0.8) / 2,
            borderColor: stateColor,
          },
        ]}
      />

      {/* Inner glow */}
      <Animated.View
        style={[
          styles.innerGlow,
          innerGlowStyle,
          {
            width: coreSize * 1.5,
            height: coreSize * 1.5,
            borderRadius: (coreSize * 1.5) / 2,
            backgroundColor: stateColor,
          },
        ]}
      />

      {/* Core orb */}
      <Animated.View
        style={[
          styles.core,
          coreStyle,
          {
            width: coreSize,
            height: coreSize,
            borderRadius: coreSize / 2,
            backgroundColor: stateColor,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
  glow: {
    position: "absolute",
  },
  outerRing: {
    position: "absolute",
    borderWidth: 2,
    backgroundColor: "transparent",
  },
  innerGlow: {
    position: "absolute",
  },
  core: {
    position: "absolute",
    shadowColor: COLORS.gold,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
    elevation: 10,
  },
});
