import { Pressable, Text, type TextStyle } from "react-native"
import { stopCode } from "@/data/gtfs/names"
import type { Stop } from "@/data/gtfs/types"
import { useTheme } from "@/lib/theme"

export type StarButtonProps = {
  stop: Stop
  starred: boolean
  onToggle: (stopCode: string) => void
  size?: number
  style?: TextStyle
}

export function StarButton({
  stop,
  starred,
  onToggle,
  size = 22,
  style,
}: StarButtonProps) {
  const { palette } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        starred
          ? `Remove ${stop.stop_name} from favorites`
          : `Add ${stop.stop_name} to favorites`
      }
      onPress={() => onToggle(stopCode(stop))}
      hitSlop={12}
      style={style}
    >
      <Text
        style={{
          fontSize: size,
          color: starred ? palette.star : palette.muted,
        }}
      >
        {starred ? "★" : "☆"}
      </Text>
    </Pressable>
  )
}
