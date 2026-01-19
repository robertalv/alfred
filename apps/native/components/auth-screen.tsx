import { Ionicons } from "@expo/vector-icons";
import * as AppleAuthentication from "expo-apple-authentication";
import * as AuthSession from "expo-auth-session";
import * as Haptics from "expo-haptics";
import * as WebBrowser from "expo-web-browser";
import React, { useState, useRef, useEffect } from "react";
import {
  Animated,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, Pattern, Rect, Circle } from "react-native-svg";

import { authClient } from "@/lib/auth-client";

// Required for web browser auth session to complete
WebBrowser.maybeCompleteAuthSession();

// Google OAuth configuration
const GOOGLE_CLIENT_ID = "876242159519-vl8m21ar3qrs24q1d3kjslqu4hs9vs0m.apps.googleusercontent.com";

// Design tokens
const COLORS = {
  background: "#111111",
  card: "#1a1a1a",
  cardHover: "#222222",
  border: "rgba(255, 255, 255, 0.05)",
  borderLight: "rgba(255, 255, 255, 0.1)",
  accent: "#3b82f6",
  error: "#ef4444",
  muted: "#71717a",
  mutedDark: "#3f3f46",
  text: "#ffffff",
};

// App version info - could be injected at build time
const APP_VERSION = "1.0.0";
const GIT_COMMIT = "47e257e";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

type AuthMode = "login" | "signup";

// Noise pattern component - creates a subtle texture overlay
function NoisePattern() {
  const [patternId] = useState(() => `noise-${Math.random().toString(36).substr(2, 9)}`);
  
  // Generate noise pattern using SVG pattern - subtle and well-blended
  const patternSize = 120;
  const noiseDots = Array.from({ length: 800 }, (_, i) => ({
    x: Math.random() * patternSize,
    y: Math.random() * patternSize,
    r: Math.random() * 0.6 + 0.2, // Very small, subtle dots
    opacity: Math.random() * 0.03 + 0.008, // Very low opacity for seamless blending
  }));

  return (
    <Svg
      width={SCREEN_WIDTH}
      height={SCREEN_HEIGHT}
      style={{ position: "absolute", top: 0, left: 0, pointerEvents: "none" }}
    >
      <Defs>
        <Pattern
          id={patternId}
          patternUnits="userSpaceOnUse"
          width={patternSize}
          height={patternSize}
        >
          {noiseDots.map((dot, i) => (
            <Circle
              key={i}
              cx={dot.x}
              cy={dot.y}
              r={dot.r}
              fill="white"
              opacity={dot.opacity}
            />
          ))}
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${patternId})`} opacity={0.5} />
    </Svg>
  );
}

export function AuthScreen() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSocialLoading, setIsSocialLoading] = useState<"apple" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAppleAvailable, setIsAppleAvailable] = useState(false);

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Check if Apple authentication is available (iOS 13+)
    if (Platform.OS === "ios") {
      AppleAuthentication.isAvailableAsync().then(setIsAppleAvailable);
    }

    // Fade in animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        delay: 200,
        useNativeDriver: true,
      }),
    ]).start();

    // Pulse animation for the dot
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.3,
          duration: 1200,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const handleSubmit = async () => {
    if (!email.trim() || !password.trim()) return;
    if (mode === "signup" && !name.trim()) return;

    setIsLoading(true);
    setError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const onSuccess = () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    };

    if (mode === "login") {
      await authClient.signIn.email(
        { email, password },
        {
          onError: (err) => {
            setError(err.error?.message || "Failed to sign in");
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            setIsLoading(false);
          },
          onSuccess,
          onFinished: () => setIsLoading(false),
        }
      );
    } else {
      await authClient.signUp.email(
        { name, email, password },
        {
          onError: (err) => {
            setError(err.error?.message || "Failed to create account");
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            setIsLoading(false);
          },
          onSuccess,
          onFinished: () => setIsLoading(false),
        }
      );
    }
  };

  const handleAppleLogin = async () => {
    setIsSocialLoading("apple");
    setError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      // Extract the user's name from Apple credential (only available on first sign-in)
      // Apple provides fullName: { givenName, familyName, ... }
      const fullName = credential.fullName;
      let displayName: string | undefined;
      
      if (fullName) {
        const parts = [fullName.givenName, fullName.familyName].filter(Boolean);
        if (parts.length > 0) {
          displayName = parts.join(" ");
        }
      }

      // Send the credential to better-auth backend
      const result = await authClient.signIn.social({
        provider: "apple",
        idToken: {
          token: credential.identityToken!,
        },
      });
      
      if (result.error) {
        setError(result.error.message || "Apple Sign In failed");
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      }
      
      // Sign in successful - now update the user's name if we have it
      if (displayName) {
        // Fetch session to ensure it's fully established
        const session = await authClient.getSession();
        
        if (session.data) {
          try {
            await authClient.updateUser({ name: displayName });
          } catch (updateErr) {
            // Silently fail - user can update name later
          }
        }
      }
      
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: any) {
      if (err.code === "ERR_REQUEST_CANCELED") {
        // User canceled, don't show error
      } else {
        setError("Apple Sign In failed");
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    } finally {
      setIsSocialLoading(null);
    }
  };

  // Google OAuth using expo-auth-session (works with Expo Go)
  const redirectUri = AuthSession.makeRedirectUri({ scheme: "alfred" });
  const discovery = AuthSession.useAutoDiscovery("https://accounts.google.com");
  
  const [googleRequest, googleResponse, promptGoogleAsync] = AuthSession.useAuthRequest(
    {
      clientId: GOOGLE_CLIENT_ID,
      redirectUri,
      scopes: ["openid", "profile", "email"],
      responseType: AuthSession.ResponseType.IdToken,
    },
    discovery
  );

  // Handle Google OAuth response
  useEffect(() => {
    if (googleResponse?.type === "success") {
      const { id_token } = googleResponse.params;
      if (id_token) {
        handleGoogleIdToken(id_token);
      }
    } else if (googleResponse?.type === "error") {
      setError("Google Sign In failed");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setIsSocialLoading(null);
    } else if (googleResponse?.type === "cancel" || googleResponse?.type === "dismiss") {
      setIsSocialLoading(null);
    }
  }, [googleResponse]);

  const handleGoogleIdToken = async (idToken: string) => {
    try {
      await authClient.signIn.social({
        provider: "google",
        idToken: {
          token: idToken,
        },
      }, {
        onSuccess: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        },
        onError: (err) => {
          setError(err.error?.message || "Google Sign In failed");
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        },
      });
    } catch {
      setError("Google Sign In failed");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsSocialLoading(null);
    }
  };

  const handleGoogleLogin = async () => {
    setIsSocialLoading("google");
    setError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    
    try {
      await promptGoogleAsync();
    } catch {
      setError("Google Sign In failed");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setIsSocialLoading(null);
    }
  };

  const toggleMode = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setMode(mode === "login" ? "signup" : "login");
    setError(null);
  };

  const isFormValid = mode === "login" 
    ? email.trim() && password.trim()
    : name.trim() && email.trim() && password.trim();

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <NoisePattern />
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
        >
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 }}>
            {/* Logo Section */}
            <Animated.View 
              style={{
                alignItems: "center",
                marginBottom: 48,
                opacity: fadeAnim,
              }}
            >
              <Image
                source={require("@/assets/logo-white.png")}
                style={{
                  width: 180,
                  height: 180,
                  resizeMode: "contain",
                }}
              />
              <Text style={{ 
                color: COLORS.mutedDark, 
                fontSize: 11, 
                letterSpacing: 3, 
                textTransform: "uppercase",
                marginTop: -48,
              }}>
                Your Life Operating System
              </Text>
            </Animated.View>

            {/* Form Section */}
            <Animated.View 
              style={{
                width: "100%",
                maxWidth: 340,
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              }}
            >
              {/* Error Message */}
              {error && (
                <View style={{ 
                  backgroundColor: "rgba(239, 68, 68, 0.1)", 
                  borderWidth: 1,
                  borderColor: "rgba(239, 68, 68, 0.2)",
                  borderRadius: 16, 
                  paddingHorizontal: 16, 
                  paddingVertical: 12, 
                  marginBottom: 16,
                }}>
                  <Text style={{ color: "#f87171", textAlign: "center", fontSize: 14 }}>
                    {error}
                  </Text>
                </View>
              )}

              {/* Social Login Buttons */}
              <View style={{ flexDirection: "row", marginBottom: 24 }}>
                {/* Apple Sign In - only show on iOS when available */}
                {isAppleAvailable && (
                  <Pressable
                    onPress={handleAppleLogin}
                    disabled={isSocialLoading !== null}
                    style={{
                      flex: 1,
                      backgroundColor: COLORS.text,
                      borderRadius: 16,
                      paddingVertical: 16,
                      alignItems: "center",
                      justifyContent: "center",
                      flexDirection: "row",
                      marginRight: 6,
                    }}
                  >
                    {isSocialLoading === "apple" ? (
                      <ActivityIndicator color={COLORS.background} size="small" />
                  ) : (
                    <>
                      <Ionicons name="logo-apple" size={20} color={COLORS.background} />
                      <Text style={{ 
                        color: COLORS.background, 
                        fontSize: 15, 
                        fontWeight: "600",
                        marginLeft: 8,
                      }}>
                        Apple
                      </Text>
                    </>
                  )}
                  </Pressable>
                )}

                {/* Google Sign In */}
                <Pressable
                  onPress={handleGoogleLogin}
                  disabled={isSocialLoading !== null}
                  style={{
                    flex: 1,
                    backgroundColor: COLORS.card,
                    borderRadius: 16,
                    paddingVertical: 16,
                    alignItems: "center",
                    justifyContent: "center",
                    flexDirection: "row",
                    borderWidth: 1,
                    borderColor: COLORS.borderLight,
                    marginLeft: isAppleAvailable ? 6 : 0,
                  }}
                >
                  {isSocialLoading === "google" ? (
                    <ActivityIndicator color={COLORS.text} size="small" />
                  ) : (
                    <>
                      <Ionicons name="logo-google" size={18} color={COLORS.text} />
                      <Text style={{ 
                        color: COLORS.text, 
                        fontSize: 15, 
                        fontWeight: "600",
                        marginLeft: 8,
                      }}>
                        Google
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>

              {/* Divider */}
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 24 }}>
                <View style={{ flex: 1, height: 1, backgroundColor: COLORS.border }} />
                <Text style={{ color: COLORS.mutedDark, fontSize: 12, marginHorizontal: 16 }}>
                  or
                </Text>
                <View style={{ flex: 1, height: 1, backgroundColor: COLORS.border }} />
              </View>

              {/* Name Field (Signup only) */}
              {mode === "signup" && (
                <View style={{ 
                  backgroundColor: COLORS.card, 
                  borderRadius: 16, 
                  marginBottom: 12,
                  borderWidth: 1,
                  borderColor: COLORS.border,
                }}>
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    placeholder="NAME"
                    placeholderTextColor={COLORS.mutedDark}
                    autoCapitalize="words"
                    style={{
                      color: COLORS.text,
                      textAlign: "center",
                      paddingVertical: 16,
                      paddingHorizontal: 20,
                      fontSize: 14,
                      letterSpacing: 3,
                      fontWeight: "500",
                    }}
                  />
                </View>
              )}

              {/* Email Field */}
              <View style={{ 
                backgroundColor: COLORS.card, 
                borderRadius: 16, 
                marginBottom: 12,
                borderWidth: 1,
                borderColor: COLORS.border,
              }}>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="EMAIL"
                  placeholderTextColor={COLORS.mutedDark}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={{
                    color: COLORS.text,
                    textAlign: "center",
                    paddingVertical: 16,
                    paddingHorizontal: 20,
                    fontSize: 14,
                    letterSpacing: 3,
                    fontWeight: "500",
                  }}
                />
              </View>

              {/* Password Field */}
              <View style={{ 
                backgroundColor: COLORS.card, 
                borderRadius: 16, 
                marginBottom: 12,
                borderWidth: 1,
                borderColor: COLORS.border,
              }}>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="PASSWORD"
                  placeholderTextColor={COLORS.mutedDark}
                  secureTextEntry
                  style={{
                    color: COLORS.text,
                    textAlign: "center",
                    paddingVertical: 16,
                    paddingHorizontal: 20,
                    fontSize: 14,
                    letterSpacing: 3,
                    fontWeight: "500",
                  }}
                />
              </View>

              {/* Submit Button */}
              <Pressable
                onPress={handleSubmit}
                disabled={!isFormValid || isLoading}
                style={{
                  backgroundColor: isFormValid && !isLoading ? COLORS.accent : COLORS.cardHover,
                  borderRadius: 16,
                  paddingVertical: 18,
                  alignItems: "center",
                  justifyContent: "center",
                  flexDirection: "row",
                  marginTop: 8,
                }}
              >
                {isLoading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Text style={{ 
                      color: isFormValid ? "#fff" : COLORS.muted, 
                      fontSize: 14, 
                      fontWeight: "600",
                      letterSpacing: 2,
                      textTransform: "uppercase",
                    }}>
                      {mode === "login" ? "Sign In" : "Create Account"}
                    </Text>
                    <Ionicons 
                      name="arrow-forward" 
                      size={18} 
                      color={isFormValid ? "#fff" : COLORS.muted}
                      style={{ marginLeft: 8 }}
                    />
                  </>
                )}
              </Pressable>

              {/* Toggle Mode Link */}
              <Pressable onPress={toggleMode} style={{ marginTop: 24 }}>
                <Text style={{ 
                  textAlign: "center", 
                  color: COLORS.muted, 
                  fontSize: 12, 
                  letterSpacing: 1,
                }}>
                  {mode === "login" ? "Don't have an account? " : "Already have an account? "}
                  <Text style={{ color: COLORS.accent, fontWeight: "600" }}>
                    {mode === "login" ? "Sign Up" : "Sign In"}
                  </Text>
                </Text>
              </Pressable>
            </Animated.View>
          </View>

          {/* Footer with Version Info */}
          <View style={{ paddingHorizontal: 32, paddingBottom: 16 }}>
            <Text style={{ 
              textAlign: "center", 
              color: COLORS.mutedDark, 
              fontSize: 9, 
              letterSpacing: 1,
              fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
            }}>
              v{APP_VERSION} ({GIT_COMMIT})
            </Text>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}
