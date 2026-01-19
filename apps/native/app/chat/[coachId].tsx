import { Ionicons } from "@expo/vector-icons";
import { api } from "@alfred/backend/convex/_generated/api";
import type { Id } from "@alfred/backend/convex/_generated/dataModel";
import { useAction, useMutation, useQuery } from "convex/react";
import * as Haptics from "expo-haptics";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Spinner } from "heroui-native";
import { Mic } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useToast } from "@/components/toast";
import { VoiceMode } from "@/components/voice";
import { MarkdownText } from "@/components/markdown-text";

// Design tokens
const COLORS = {
  background: "#050505",
  card: "#121212",
  cardHover: "#1a1a1a",
  border: "rgba(255, 255, 255, 0.05)",
  accent: "#3b82f6",
  gold: "#d4af37",
  success: "#10b981",
  warning: "#f97316",
  error: "#ef4444",
  muted: "#71717a",
  mutedDark: "#3f3f46",
  text: "#ffffff",
  textSecondary: "#a1a1aa",
};

type Message = {
  _id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
};

function StreamingCursor() {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.3, duration: 500, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={{
        opacity,
        width: 8,
        height: 16,
        backgroundColor: COLORS.accent,
        borderRadius: 2,
        marginLeft: 2,
      }}
    />
  );
}

function MessageBubble({ 
  message, 
  isNew = false,
  isStreaming = false,
  screenWidth,
}: { 
  message: Message; 
  isNew?: boolean;
  isStreaming?: boolean;
  screenWidth: number;
}) {
  const isUser = message.role === "user";
  const opacity = useRef(new Animated.Value(isNew ? 0 : 1)).current;
  const translateY = useRef(new Animated.Value(isNew ? 10 : 0)).current;

  useEffect(() => {
    if (isNew) {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isNew, opacity, translateY]);

  // Don't render empty streaming messages (show TypingIndicator instead)
  if (isStreaming && !message.content) {
    return null;
  }

  const maxBubbleWidth = screenWidth * 0.75; // 75% of screen width

  return (
    <Animated.View
      style={{ 
        opacity, 
        transform: [{ translateY }],
        width: "100%",
        flexDirection: "row",
        justifyContent: isUser ? "flex-end" : "flex-start",
        marginBottom: 12,
        paddingHorizontal: 16,
      }}
    >
      <View
        style={{
          maxWidth: maxBubbleWidth,
          borderRadius: 24,
          paddingHorizontal: 16,
          paddingVertical: 12,
          backgroundColor: isUser ? COLORS.card : COLORS.cardHover,
          borderWidth: 1,
          borderColor: COLORS.border,
          borderBottomRightRadius: isUser ? 8 : 24,
          borderBottomLeftRadius: isUser ? 24 : 8,
        }}
      >
        {!isUser && (
          <Text 
            style={{ 
              color: COLORS.accent, 
              fontSize: 10, 
              letterSpacing: 1.5, 
              textTransform: "uppercase",
              marginBottom: 6,
            }}
          >
            Alfred
          </Text>
        )}
        {isUser ? (
          <Text style={{ color: COLORS.text, fontSize: 15, lineHeight: 22 }}>
            {message.content}
          </Text>
        ) : (
          <>
            <MarkdownText>{message.content}</MarkdownText>
            {isStreaming && (
              <View style={{ flexDirection: "row", justifyContent: "flex-start", marginTop: 4 }}>
                <StreamingCursor />
              </View>
            )}
          </>
        )}
        {!isStreaming && (
          <Text 
            style={{ 
              color: COLORS.mutedDark, 
              fontSize: 10, 
              marginTop: 8,
              textAlign: isUser ? "right" : "left",
            }}
          >
            {new Date(message.timestamp).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
          </Text>
        )}
      </View>
    </Animated.View>
  );
}

function TypingIndicator() {
  const dot1 = useRef(new Animated.Value(0.3)).current;
  const dot2 = useRef(new Animated.Value(0.3)).current;
  const dot3 = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const animate = (dot: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dot, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(dot, {
            toValue: 0.3,
            duration: 300,
            useNativeDriver: true,
          }),
        ])
      );
    };

    const animations = [
      animate(dot1, 0),
      animate(dot2, 150),
      animate(dot3, 300),
    ];

    animations.forEach((a) => a.start());
    return () => animations.forEach((a) => a.stop());
  }, [dot1, dot2, dot3]);

  return (
    <View style={{ flexDirection: "row", justifyContent: "flex-start", marginBottom: 12, paddingHorizontal: 16 }}>
      <View 
        style={{ 
          borderRadius: 24, 
          borderBottomLeftRadius: 8,
          paddingHorizontal: 20, 
          paddingVertical: 16,
          backgroundColor: COLORS.cardHover, 
          borderWidth: 1, 
          borderColor: COLORS.border,
        }}
      >
        <Text 
          style={{ 
            color: COLORS.accent, 
            fontSize: 10, 
            letterSpacing: 1.5, 
            textTransform: "uppercase",
            marginBottom: 8,
          }}
        >
          Alfred
        </Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Animated.View
            style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.accent, opacity: dot1 }}
          />
          <Animated.View
            style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.accent, opacity: dot2 }}
          />
          <Animated.View
            style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.accent, opacity: dot3 }}
          />
        </View>
      </View>
    </View>
  );
}

function LoadingSkeleton() {
  const fadeAnim = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(fadeAnim, { toValue: 0.6, duration: 800, useNativeDriver: true }),
        Animated.timing(fadeAnim, { toValue: 0.3, duration: 800, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  return (
    <View style={{ flex: 1, padding: 16 }}>
      {[1, 2, 3].map((i) => (
        <Animated.View 
          key={i}
          style={{ 
            marginBottom: 12, 
            alignSelf: i % 2 === 0 ? "flex-end" : "flex-start",
            opacity: fadeAnim,
          }}
        >
          <View 
            style={{ 
              borderRadius: 24,
              paddingHorizontal: 20, 
              paddingVertical: 16,
              backgroundColor: COLORS.card, 
              width: i % 2 === 0 ? 200 : 260,
            }}
          >
            <View style={{ height: 12, width: "100%", borderRadius: 6, marginBottom: 8, backgroundColor: COLORS.cardHover }} />
            <View style={{ height: 12, width: "75%", borderRadius: 6, backgroundColor: COLORS.cardHover }} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

export default function ChatScreen() {
  const { coachId } = useLocalSearchParams<{ coachId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const flatListRef = useRef<FlatList>(null);
  const { showToast } = useToast();
  const { width: screenWidth } = useWindowDimensions();

  const [inputText, setInputText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [conversationId, setConversationId] = useState<Id<"conversations"> | null>(null);
  const [lastMessageCount, setLastMessageCount] = useState(0);
  const [showVoiceMode, setShowVoiceMode] = useState(false);

  // Queries
  const coach = useQuery(api.coaches.get, { id: coachId as Id<"coaches"> });
  const user = useQuery(api.users.getCurrentUser);
  const messages = useQuery(
    api.messages.list,
    conversationId ? { conversationId } : "skip"
  );

  // Mutations and actions
  const getOrCreateConversation = useMutation(api.conversations.getOrCreateWithCoach);
  const getOrCreateUser = useMutation(api.users.getOrCreateCurrentUser);
  const streamingChat = useAction(api.ai.streamingChat);

  // Ensure user profile exists and get/create conversation when component mounts
  useEffect(() => {
    async function initConversation() {
      if (user && coachId && !conversationId) {
        try {
          const convId = await getOrCreateConversation({
            userId: user._id,
            coachId: coachId as Id<"coaches">,
          });
          setConversationId(convId);
        } catch (error) {
          console.error("Failed to get/create conversation:", error);
          showToast("Failed to start conversation", "error");
        }
      } else if (user === null && coachId) {
        // User is authenticated but no Alfred profile yet - create one
        try {
          const newUser = await getOrCreateUser();
          if (newUser) {
            const convId = await getOrCreateConversation({
              userId: newUser._id,
              coachId: coachId as Id<"coaches">,
            });
            setConversationId(convId);
          }
        } catch (error) {
          console.error("Failed to create user/conversation:", error);
          showToast("Failed to set up your profile", "error");
        }
      }
    }
    initConversation();
  }, [user, coachId, conversationId, getOrCreateConversation, getOrCreateUser, showToast]);

  // Debug: track showVoiceMode changes
  useEffect(() => {
    console.log("[ChatScreen] showVoiceMode changed to:", showVoiceMode);
  }, [showVoiceMode]);

  // Scroll to bottom when new messages arrive or content updates during streaming
  useEffect(() => {
    if (messages && messages.length > 0) {
      const isNewMessage = messages.length > lastMessageCount;
      setLastMessageCount(messages.length);
      
      if (isNewMessage || isStreaming) {
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
      }
    }
  }, [messages?.length, messages?.[messages?.length - 1]?.content?.length, lastMessageCount, isStreaming]);

  const handleSend = useCallback(async () => {
    if (!inputText.trim() || !user || !conversationId) return;

    const messageText = inputText.trim();
    setInputText("");
    setIsStreaming(true);

    // Haptic feedback on send
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      const result = await streamingChat({
        userId: user._id,
        conversationId,
        content: messageText,
      });
      
      if (result.success) {
        // Success haptic
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        // Partial success - message exists but had an error
        showToast("Response may be incomplete", "warning");
      }
    } catch (error) {
      console.error("Failed to send message:", error);
      const errorMessage = error instanceof Error ? error.message : "Failed to send message";
      showToast(errorMessage, "error");
      // Restore the message so user can retry
      setInputText(messageText);
      // Error haptic
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsStreaming(false);
    }
  }, [inputText, user, conversationId, streamingChat, showToast]);

  if (!coach) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.background }}>
        <Spinner size="lg" />
      </View>
    );
  }

  const isLoadingConversation = user !== undefined && user !== null && !conversationId;

  return (
    <>
      <Stack.Screen
        options={{
          headerTitle: coach.name,
          headerStyle: {
            backgroundColor: COLORS.background,
          },
          headerTintColor: COLORS.text,
          headerTitleStyle: {
            color: COLORS.text,
            fontWeight: "600",
          },
          headerShadowVisible: false,
          headerLeft: () => (
            <Pressable 
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.back();
              }} 
              style={{ marginRight: 16 }}
            >
              <Ionicons name="arrow-back" size={24} color={COLORS.text} />
            </Pressable>
          ),
          headerRight: () => (
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                setShowVoiceMode(true);
              }}
              style={{ 
                marginLeft: 16, 
                width: 40, 
                height: 40, 
                borderRadius: 20, 
                alignItems: "center", 
                justifyContent: "center",
                backgroundColor: `${COLORS.gold}20`,
              }}
            >
              <Mic size={20} color={COLORS.gold} />
            </Pressable>
          ),
        }}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1, backgroundColor: COLORS.background }}
        keyboardVerticalOffset={100}
      >
        {/* Messages */}
        {isLoadingConversation ? (
          <LoadingSkeleton />
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages ?? []}
            keyExtractor={(item) => item._id}
            renderItem={({ item, index }) => {
              const isLastMessage = index === (messages?.length ?? 0) - 1;
              const isStreamingMessage = isStreaming && isLastMessage && item.role === "assistant";
              return (
                <MessageBubble 
                  message={item} 
                  isNew={isLastMessage && lastMessageCount < (messages?.length ?? 0)}
                  isStreaming={isStreamingMessage}
                  screenWidth={screenWidth}
                />
              );
            }}
            contentContainerStyle={{
              paddingTop: 16,
              paddingBottom: 16,
              flexGrow: 1,
            }}
            ListEmptyComponent={
              <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 }}>
                <View 
                  style={{ 
                    width: 80, 
                    height: 80, 
                    borderRadius: 40, 
                    alignItems: "center", 
                    justifyContent: "center", 
                    marginBottom: 20,
                    backgroundColor: `${COLORS.accent}15`,
                  }}
                >
                  <Text style={{ fontSize: 36 }}>{coach.icon || "🎩"}</Text>
                </View>
                <Text style={{ color: COLORS.text, fontSize: 20, fontWeight: "600", textAlign: "center" }}>
                  Start a conversation with {coach.name}
                </Text>
                <Text style={{ color: COLORS.muted, textAlign: "center", marginTop: 8 }}>
                  {coach.description}
                </Text>
              </View>
            }
                        ListFooterComponent={() => {
              // Show typing indicator only when streaming but no content yet
              const lastMessage = messages?.[messages.length - 1];
              const showTypingIndicator = isStreaming && 
                (!lastMessage || lastMessage.role !== "assistant" || !lastMessage.content);
              return showTypingIndicator ? <TypingIndicator /> : null;
            }}
            showsVerticalScrollIndicator={false}
          />
        )}

        {/* Input */}
        <View
          style={{ 
            paddingHorizontal: 16,
            paddingTop: 12,
            backgroundColor: COLORS.background, 
            borderTopWidth: 1, 
            borderTopColor: COLORS.border,
            paddingBottom: insets.bottom || 12,
          }}
        >
          <View 
            style={{ 
              flexDirection: "row", 
              alignItems: "flex-end", 
              gap: 12, 
              padding: 8, 
              borderRadius: 24,
              backgroundColor: COLORS.card, 
              borderWidth: 1, 
              borderColor: COLORS.border,
            }}
          >
            <TextInput
              value={inputText}
              onChangeText={setInputText}
              placeholder="Type a message..."
              placeholderTextColor={COLORS.mutedDark}
              multiline
              maxLength={2000}
              style={{ 
                flex: 1,
                paddingHorizontal: 16,
                paddingVertical: 8,
                color: COLORS.text, 
                minHeight: 40,
                maxHeight: 120,
                fontSize: 15,
              }}
              editable={!isStreaming}
            />
            <Pressable
              onPress={handleSend}
              disabled={!inputText.trim() || isStreaming}
              style={{ 
                width: 44,
                height: 44,
                borderRadius: 16,
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 2,
                backgroundColor: inputText.trim() && !isStreaming ? COLORS.accent : COLORS.cardHover,
              }}
            >
              {isStreaming ? (
                <Spinner size="sm" />
              ) : (
                <Ionicons
                  name="arrow-up"
                  size={20}
                  color={inputText.trim() ? "#fff" : COLORS.muted}
                />
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Voice Mode Modal */}
      <VoiceMode
        visible={showVoiceMode}
        onClose={() => setShowVoiceMode(false)}
        coachName={coach.name}
        coachDescription={coach.description}
        userName={user?.name}
      />
    </>
  );
}
