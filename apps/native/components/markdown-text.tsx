import React from "react";
import { Platform, StyleSheet } from "react-native";
import Markdown from "react-native-markdown-display";

// Design tokens matching the app's dark theme
const COLORS = {
  background: "#050505",
  card: "#121212",
  cardHover: "#1a1a1a",
  codeBackground: "#0d1117",
  codeBorder: "#30363d",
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
  // Syntax highlighting colors (GitHub dark theme inspired)
  syntax: {
    keyword: "#ff7b72",
    string: "#a5d6ff",
    comment: "#8b949e",
    function: "#d2a8ff",
    number: "#79c0ff",
    operator: "#ff7b72",
    variable: "#ffa657",
  },
};

const markdownStyles = StyleSheet.create({
  // Base text styles
  body: {
    color: COLORS.text,
    fontSize: 15,
    lineHeight: 22,
  },
  paragraph: {
    marginTop: 0,
    marginBottom: 8,
    color: COLORS.text,
    fontSize: 15,
    lineHeight: 22,
  },
  // Headings
  heading1: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: "700" as const,
    marginBottom: 12,
    marginTop: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingBottom: 8,
  },
  heading2: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "600" as const,
    marginBottom: 10,
    marginTop: 14,
  },
  heading3: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "600" as const,
    marginBottom: 8,
    marginTop: 12,
  },
  heading4: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "600" as const,
    marginBottom: 6,
    marginTop: 10,
  },
  // Emphasis
  strong: {
    fontWeight: "700" as const,
    color: COLORS.text,
  },
  em: {
    fontStyle: "italic" as const,
    color: COLORS.text,
  },
  s: {
    textDecorationLine: "line-through" as const,
    color: COLORS.muted,
  },
  // Links
  link: {
    color: COLORS.accent,
    textDecorationLine: "underline" as const,
  },
  // Inline code
  code_inline: {
    backgroundColor: COLORS.codeBackground,
    color: "#e6edf3",
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 13,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: COLORS.codeBorder,
  },
  // Code blocks
  fence: {
    backgroundColor: COLORS.codeBackground,
    borderRadius: 8,
    padding: 12,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.codeBorder,
  },
  code_block: {
    backgroundColor: COLORS.codeBackground,
    color: "#e6edf3",
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 13,
    lineHeight: 20,
    borderRadius: 8,
    padding: 12,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.codeBorder,
  },
  // Lists
  bullet_list: {
    marginVertical: 4,
  },
  ordered_list: {
    marginVertical: 4,
  },
  list_item: {
    marginVertical: 2,
    flexDirection: "row" as const,
  },
  bullet_list_icon: {
    color: COLORS.accent,
    fontSize: 15,
    marginRight: 8,
    lineHeight: 22,
  },
  ordered_list_icon: {
    color: COLORS.accent,
    fontSize: 15,
    marginRight: 8,
    lineHeight: 22,
  },
  bullet_list_content: {
    flex: 1,
  },
  ordered_list_content: {
    flex: 1,
  },
  // Blockquotes
  blockquote: {
    backgroundColor: `${COLORS.accent}10`,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.accent,
    paddingLeft: 12,
    paddingVertical: 8,
    marginVertical: 8,
    borderRadius: 4,
  },
  // Horizontal rule
  hr: {
    backgroundColor: COLORS.border,
    height: 1,
    marginVertical: 16,
  },
  // Tables
  table: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    marginVertical: 8,
  },
  thead: {
    backgroundColor: COLORS.card,
  },
  th: {
    padding: 8,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
    fontWeight: "600" as const,
  },
  tr: {
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  td: {
    padding: 8,
    borderRightWidth: 1,
    borderColor: COLORS.border,
  },
  // Images
  image: {
    borderRadius: 8,
    marginVertical: 8,
  },
});

interface MarkdownTextProps {
  children: string;
  style?: object;
}

export function MarkdownText({ children, style }: MarkdownTextProps) {
  if (!children) return null;

  return (
    <Markdown style={{ ...markdownStyles, ...style }}>
      {children}
    </Markdown>
  );
}

export default MarkdownText;
