import { Ionicons } from "@expo/vector-icons";
import { api } from "@alfred/backend/convex/_generated/api";
import type { Doc, Id } from "@alfred/backend/convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { Spinner } from "heroui-native";
import React, { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  COLORS,
  CATEGORY_CONFIG,
  HABIT_TYPE_CONFIG,
} from "../../components/habits";

type Category =
  | "activity"
  | "health"
  | "body"
  | "sleep"
  | "mental"
  | "nutrition"
  | "productivity"
  | "social"
  | "other";

// Icon mapping for template icons (lucide to ionicons)
const TEMPLATE_ICONS: Record<string, string> = {
  footsteps: "footsteps-outline",
  walk: "walk-outline",
  bicycle: "bicycle-outline",
  water: "water-outline",
  body: "body-outline",
  barbell: "barbell-outline",
  fitness: "fitness-outline",
  "trending-up": "trending-up-outline",
  flame: "flame-outline",
  man: "man-outline",
  scale: "scale-outline",
  analytics: "analytics-outline",
  heart: "heart-outline",
  moon: "moon-outline",
  sunny: "sunny-outline",
  "phone-portrait": "phone-portrait-outline",
  time: "time-outline",
  leaf: "leaf-outline",
  book: "book-outline",
  sparkles: "sparkles-outline",
  cafe: "cafe-outline",
  wine: "wine-outline",
  nutrition: "nutrition-outline",
  "fast-food": "fast-food-outline",
  medical: "medical-outline",
  calendar: "calendar-outline",
  flash: "flash-outline",
  mail: "mail-outline",
  bed: "bed-outline",
  pause: "pause-outline",
  "checkmark-circle": "checkmark-circle-outline",
  call: "call-outline",
  "hand-left": "hand-left-outline",
  "hand-right": "hand-right-outline",
  happy: "happy-outline",
  chatbubbles: "chatbubbles-outline",
  default: "checkbox-outline",
};

function TemplateCard({
  template,
  onPress,
}: {
  template: Doc<"habitTemplates">;
  onPress: () => void;
}) {
  const categoryConfig = CATEGORY_CONFIG[template.category];
  const typeConfig = HABIT_TYPE_CONFIG[template.habitType];
  const iconName = TEMPLATE_ICONS[template.icon] || TEMPLATE_ICONS.default;

  return (
    <Pressable
      onPress={onPress}
      style={{
        padding: 16,
        borderRadius: 20,
        backgroundColor: COLORS.card,
        borderWidth: 1,
        borderColor: COLORS.border,
        marginBottom: 10,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {/* Icon */}
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: `${template.color || categoryConfig?.color}20`,
            marginRight: 14,
          }}
        >
          <Ionicons
            name={iconName as any}
            size={24}
            color={template.color || categoryConfig?.color}
          />
        </View>

        {/* Content */}
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text
              style={{
                color: COLORS.text,
                fontSize: 16,
                fontWeight: "600",
              }}
              numberOfLines={1}
            >
              {template.name}
            </Text>
            {template.isPopular && (
              <View
                style={{
                  paddingHorizontal: 6,
                  paddingVertical: 2,
                  borderRadius: 8,
                  backgroundColor: `${COLORS.warning}20`,
                }}
              >
                <Text
                  style={{
                    color: COLORS.warning,
                    fontSize: 10,
                    fontWeight: "600",
                  }}
                >
                  Popular
                </Text>
              </View>
            )}
          </View>

          {template.description && (
            <Text
              style={{
                color: COLORS.muted,
                fontSize: 13,
                marginTop: 4,
              }}
              numberOfLines={1}
            >
              {template.description}
            </Text>
          )}

          {/* Meta info */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginTop: 6,
              gap: 8,
            }}
          >
            {/* Type badge */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: 10,
                backgroundColor: `${COLORS.muted}15`,
              }}
            >
              <Ionicons
                name={typeConfig?.icon as any}
                size={12}
                color={COLORS.muted}
              />
              <Text
                style={{
                  color: COLORS.muted,
                  fontSize: 11,
                  fontWeight: "500",
                  marginLeft: 4,
                }}
              >
                {typeConfig?.label}
              </Text>
            </View>

            {/* Goal */}
            {template.suggestedGoalValue && (
              <Text style={{ color: COLORS.mutedDark, fontSize: 11 }}>
                {template.suggestedGoalValue} {template.suggestedGoalUnit}
              </Text>
            )}
          </View>
        </View>

        {/* Add button */}
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: `${COLORS.accent}20`,
          }}
        >
          <Ionicons name="add" size={22} color={COLORS.accent} />
        </View>
      </View>
    </Pressable>
  );
}

export default function TemplatesScreen() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);

  // Queries
  const templatesByCategory = useQuery(api.habitTemplates.getByCategory);
  const popularTemplates = useQuery(api.habitTemplates.getPopular, { limit: 6 });

  // Mutations
  const createFromTemplate = useMutation(api.routines.createFromTemplate);
  const ensureTemplatesSeeded = useMutation(api.habitTemplates.ensureTemplatesSeeded);

  // Seed templates if empty
  React.useEffect(() => {
    async function seedIfEmpty() {
      if (templatesByCategory !== undefined && templatesByCategory.length === 0 && !isSeeding) {
        setIsSeeding(true);
        try {
          await ensureTemplatesSeeded({});
        } catch (error) {
          console.error("Error seeding templates:", error);
        } finally {
          setIsSeeding(false);
        }
      }
    }
    seedIfEmpty();
  }, [templatesByCategory]);

  // Loading state
  if (templatesByCategory === undefined || popularTemplates === undefined || isSeeding) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={["top"]}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Spinner size="lg" />
          {isSeeding && (
            <Text style={{ color: COLORS.muted, fontSize: 14, marginTop: 12 }}>
              Loading templates...
            </Text>
          )}
        </View>
      </SafeAreaView>
    );
  }

  // Filter templates by search and category
  const filteredCategories = templatesByCategory
    .filter((cat) => !selectedCategory || cat.category === selectedCategory)
    .map((cat) => ({
      ...cat,
      templates: cat.templates.filter(
        (t) =>
          !searchQuery ||
          t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          t.description?.toLowerCase().includes(searchQuery.toLowerCase())
      ),
    }))
    .filter((cat) => cat.templates.length > 0);

  const handleSelectTemplate = async (template: Doc<"habitTemplates">) => {
    if (isCreating) return;

    Alert.alert(
      "Add Habit",
      `Add "${template.name}" to your habits?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Add",
          onPress: async () => {
            setIsCreating(true);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            try {
              await createFromTemplate({
                templateId: template._id,
              });
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              router.back();
            } catch (error) {
              console.error("Error creating habit from template:", error);
              Alert.alert("Error", "Failed to create habit. Please try again.");
            } finally {
              setIsCreating(false);
            }
          },
        },
      ]
    );
  };

  const categories = Object.keys(CATEGORY_CONFIG) as Category[];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={["top"]}>
      {/* Header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 16,
          paddingVertical: 12,
          borderBottomWidth: 1,
          borderBottomColor: COLORS.border,
        }}
      >
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.back();
          }}
          style={{ padding: 4 }}
        >
          <Ionicons name="arrow-back" size={28} color={COLORS.text} />
        </Pressable>
        <Text
          style={{
            flex: 1,
            color: COLORS.text,
            fontSize: 18,
            fontWeight: "600",
            marginLeft: 12,
          }}
        >
          Habit Templates
        </Text>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Search */}
        <View style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: COLORS.card,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: COLORS.border,
              paddingHorizontal: 14,
            }}
          >
            <Ionicons name="search" size={20} color={COLORS.muted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search templates..."
              placeholderTextColor={COLORS.muted}
              style={{
                flex: 1,
                color: COLORS.text,
                fontSize: 15,
                paddingVertical: 14,
                marginLeft: 10,
              }}
            />
            {searchQuery.length > 0 && (
              <Pressable
                onPress={() => setSearchQuery("")}
                style={{ padding: 4 }}
              >
                <Ionicons name="close-circle" size={20} color={COLORS.muted} />
              </Pressable>
            )}
          </View>
        </View>

        {/* Category Filter */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: 16,
            gap: 8,
          }}
        >
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setSelectedCategory(null);
            }}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 16,
              backgroundColor: !selectedCategory ? COLORS.accent : COLORS.card,
              borderWidth: 1,
              borderColor: !selectedCategory ? COLORS.accent : COLORS.border,
            }}
          >
            <Text
              style={{
                color: !selectedCategory ? "#fff" : COLORS.textSecondary,
                fontSize: 13,
                fontWeight: !selectedCategory ? "600" : "400",
              }}
            >
              All
            </Text>
          </Pressable>
          {categories.map((cat) => {
            const config = CATEGORY_CONFIG[cat];
            const isSelected = selectedCategory === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSelectedCategory(isSelected ? null : cat);
                }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 16,
                  backgroundColor: isSelected ? `${config.color}20` : COLORS.card,
                  borderWidth: 1,
                  borderColor: isSelected ? config.color : COLORS.border,
                }}
              >
                <Ionicons
                  name={config.icon as any}
                  size={14}
                  color={isSelected ? config.color : COLORS.muted}
                  style={{ marginRight: 6 }}
                />
                <Text
                  style={{
                    color: isSelected ? config.color : COLORS.textSecondary,
                    fontSize: 13,
                    fontWeight: isSelected ? "600" : "400",
                  }}
                >
                  {config.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Popular Templates (only show when no filter) */}
        {!selectedCategory && !searchQuery && popularTemplates.length > 0 && (
          <View style={{ marginBottom: 20 }}>
            <Text
              style={{
                color: COLORS.textSecondary,
                fontSize: 12,
                fontWeight: "600",
                textTransform: "uppercase",
                letterSpacing: 1,
                paddingHorizontal: 16,
                marginBottom: 12,
              }}
            >
              Popular
            </Text>
            <View style={{ paddingHorizontal: 16 }}>
              {popularTemplates.map((template) => (
                <TemplateCard
                  key={template._id}
                  template={template}
                  onPress={() => handleSelectTemplate(template)}
                />
              ))}
            </View>
          </View>
        )}

        {/* Templates by Category */}
        {filteredCategories.length > 0 ? (
          filteredCategories.map((category) => {
            const config = CATEGORY_CONFIG[category.category as Category];
            return (
              <View key={category.category} style={{ marginBottom: 24 }}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    paddingHorizontal: 16,
                    marginBottom: 12,
                  }}
                >
                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: `${config?.color}20`,
                      marginRight: 10,
                    }}
                  >
                    <Ionicons
                      name={config?.icon as any}
                      size={16}
                      color={config?.color}
                    />
                  </View>
                  <Text
                    style={{
                      color: COLORS.text,
                      fontSize: 16,
                      fontWeight: "600",
                    }}
                  >
                    {config?.label}
                  </Text>
                  <Text
                    style={{
                      color: COLORS.muted,
                      fontSize: 13,
                      marginLeft: 8,
                    }}
                  >
                    {category.count}
                  </Text>
                </View>
                <View style={{ paddingHorizontal: 16 }}>
                  {category.templates.map((template) => (
                    <TemplateCard
                      key={template._id}
                      template={template}
                      onPress={() => handleSelectTemplate(template)}
                    />
                  ))}
                </View>
              </View>
            );
          })
        ) : (
          <View
            style={{
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              padding: 40,
            }}
          >
            <Ionicons name="search-outline" size={48} color={COLORS.muted} />
            <Text
              style={{
                color: COLORS.text,
                fontSize: 18,
                fontWeight: "600",
                marginTop: 16,
                textAlign: "center",
              }}
            >
              No templates found
            </Text>
            <Text
              style={{
                color: COLORS.muted,
                fontSize: 14,
                marginTop: 8,
                textAlign: "center",
              }}
            >
              Try a different search or category
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Loading overlay */}
      {isCreating && (
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0,0,0,0.5)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            style={{
              padding: 24,
              borderRadius: 20,
              backgroundColor: COLORS.card,
              alignItems: "center",
            }}
          >
            <Spinner size="lg" />
            <Text
              style={{
                color: COLORS.text,
                fontSize: 14,
                marginTop: 12,
              }}
            >
              Creating habit...
            </Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}
