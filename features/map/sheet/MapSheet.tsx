import { useMemo, type ReactNode, type Ref } from "react"
import { StyleSheet, View } from "react-native"
import BottomSheet, {
  BottomSheetBackdrop,
  useBottomSheetSpringConfigs,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet"
import { Attribution } from "@/components/Attribution"
import { useTheme } from "@/lib/theme"
import type { MapLayout } from "../useMapLayout"
import { FULL, HALF, HANDLE_HEIGHT, PEEK } from "./detents"

/** How far a drag has to go before the sheet follows. The default is less. */
const DRAG_THRESHOLD: [number, number] = [-18, 18]

/** The sheet over the map, with the attribution under whatever is in it. */
export function MapSheet({
  ref,
  layout: { detents, detent, setDetent, tabBarOverlap },
  children,
}: {
  ref: Ref<BottomSheet>
  layout: MapLayout
  children: ReactNode
}) {
  const { palette } = useTheme()
  const snapPoints = useMemo(() => [...detents], [detents])
  const animationConfigs = useBottomSheetSpringConfigs({
    damping: 90,
    stiffness: 650,
    mass: 0.7,
    overshootClamping: true,
  })

  return (
    <BottomSheet
      ref={ref}
      index={PEEK}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      enablePanDownToClose={false}
      activeOffsetY={DRAG_THRESHOLD}
      animationConfigs={animationConfigs}
      backdropComponent={Backdrop}
      backgroundStyle={{ backgroundColor: palette.background }}
      handleIndicatorStyle={{ backgroundColor: palette.muted }}
      onChange={setDetent}
    >
      {/* Until bottom-sheet has measured itself, its content can be any height.
          Without a limit, a list would then be too tall to scroll to its end. */}
      <View
        testID="sheet-content"
        style={[styles.fill, { maxHeight: detents[FULL] - HANDLE_HEIGHT }]}
      >
        {children}
        {/* It would take the place of the only row, and that shows no times. */}
        {detent === PEEK ? null : (
          <View
            testID="sheet-attribution"
            style={{ paddingBottom: tabBarOverlap }}
          >
            <Attribution />
          </View>
        )}
      </View>
    </BottomSheet>
  )
}

/** Dims what is left of the map at full height. A tap lowers the sheet. */
function Backdrop(props: BottomSheetBackdropProps) {
  return (
    <BottomSheetBackdrop
      {...props}
      appearsOnIndex={FULL}
      disappearsOnIndex={HALF}
      pressBehavior={HALF}
    />
  )
}

const styles = StyleSheet.create({ fill: { flex: 1 } })
