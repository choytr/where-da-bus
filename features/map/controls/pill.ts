import { StyleSheet } from "react-native"

const PILL_HEIGHT = 34

/** The look shared by the pills that float over the map. */
export const pill = StyleSheet.create({
  box: {
    height: PILL_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: PILL_HEIGHT / 2,
    borderWidth: StyleSheet.hairlineWidth,
  },
  text: { fontSize: 14, fontWeight: "600" },
})

export { PILL_HEIGHT }
