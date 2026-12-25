import type { ReactNode } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { useTheme } from "@/lib/theme"

// The pieces of a page that looks like iOS Settings: headed groups of rows.

/** Rows in a rounded box, under a heading. */
export function Group({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  const { palette } = useTheme()
  return (
    <>
      <Text style={[styles.title, { color: palette.muted }]}>{title}</Text>
      <View
        style={[
          styles.group,
          { backgroundColor: palette.section, borderColor: palette.border },
        ]}
      >
        {children}
      </View>
    </>
  )
}

/** The line above every row in a group but the first. */
export function useDivider() {
  const { palette } = useTheme()
  return {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.border,
  }
}

/** A row that does something. Never the first one in its group. */
export function ActionRow({
  label,
  onPress,
  destructive = false,
  disabled = false,
  busy,
}: {
  label: string
  onPress: () => void
  destructive?: boolean
  disabled?: boolean
  busy?: boolean
}) {
  const { palette } = useTheme()
  const divider = useDivider()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.action, divider, disabled && styles.disabled]}
    >
      <Text
        style={[
          styles.actionText,
          { color: destructive ? palette.warning : palette.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  )
}

/** Small print under a group. */
export function Footnote({
  children,
  warning = false,
}: {
  children: ReactNode
  warning?: boolean
}) {
  const { palette } = useTheme()
  return (
    <Text
      style={[
        footnoteStyle,
        { color: warning ? palette.warning : palette.muted },
      ]}
    >
      {children}
    </Text>
  )
}

const styles = StyleSheet.create({
  title: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.6,
    marginTop: 16,
    marginLeft: 4,
  },
  group: {
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  action: { padding: 14, minHeight: 48, justifyContent: "center" },
  actionText: { fontSize: 16 },
  disabled: { opacity: 0.5 },
  footnote: { fontSize: 12, lineHeight: 17, marginLeft: 4 },
})

export const footnoteStyle = styles.footnote
