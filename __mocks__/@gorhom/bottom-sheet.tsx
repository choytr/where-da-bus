import { createElement, useImperativeHandle, useState, type Ref } from "react"
import { FlatList, SectionList } from "react-native"
import type { BottomSheetProps } from "@gorhom/bottom-sheet"
import * as spies from "@/testing/map"

/** Moves at once, and like the real one does nothing if it is already there. */
export default function BottomSheet({
  ref,
  index: initialIndex = 0,
  onChange,
  ...props
}: BottomSheetProps & { ref?: Ref<unknown> }) {
  const [index, setIndex] = useState(initialIndex)
  const moveTo = (next: number) => {
    setIndex(next)
    onChange?.(next, 0, 0)
  }
  useImperativeHandle(ref, () => ({
    snapToIndex: (next: number) => {
      spies.snapToIndex(next)
      if (next !== index) moveTo(next)
    },
  }))
  return createElement("BottomSheet", {
    testID: "bottom-sheet",
    ...props,
    index,
    onChange: moveTo,
  })
}

export const BottomSheetBackdrop = () => null
export const BottomSheetFlatList = FlatList
export const BottomSheetSectionList = SectionList
export const useBottomSheetSpringConfigs = (configs: unknown) => configs
