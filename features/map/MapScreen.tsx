import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react"
import { StyleSheet, View } from "react-native"
import type BottomSheet from "@gorhom/bottom-sheet"
import * as Linking from "expo-linking"
import MapView, {
  type LongPressEvent,
  type MarkerPressEvent,
} from "react-native-maps"
import { routeTitle } from "@/data/gtfs/names"
import { useGtfsQueries } from "@/data/gtfs/queries"
import type { RouteSummary, Stop } from "@/data/gtfs/types"
import type { Arrival, TheBusClient } from "@/data/thebus"
import { sameRoute } from "@/data/thebus/fleet"
import { metersBetween, type Coords } from "@/lib/distance"
import { useMapRequests, type MapRequest } from "@/lib/showOnMap"
import { LocationNotice, locationNotice } from "./controls/LocationNotice"
import { COMPASS_OFFSET, EDGE, controlPositions } from "./controls/positions"
import { RecenterButton } from "./controls/RecenterButton"
import { RoutePill } from "./controls/RoutePill"
import { SearchAreaButton } from "./controls/SearchAreaButton"
import { SearchBar } from "./controls/SearchBar"
import { BusMarker } from "./markers/BusMarker"
import { placeLabels, scaleOf } from "./markers/labels"
import { PendingMarker } from "./markers/PendingMarker"
import { StopMarker } from "./markers/StopMarker"
import { visibleCenter } from "./region"
import type { BusOnMap } from "./route/buses"
import { findRoute } from "./route/direction"
import { RouteArrows } from "./route/RouteArrows"
import { RouteLine } from "./route/RouteLine"
import { useRouteLayer } from "./route/useRouteLayer"
import { SearchOverlay } from "./search/SearchOverlay"
import type { RouteChoice } from "./selection"
import { FULL, HALF, PEEK } from "./sheet/detents"
import { MapSheet } from "./sheet/MapSheet"
import { NearbyStops } from "./sheet/NearbyStops"
import { RouteStops } from "./sheet/RouteStops"
import { StopCard } from "./sheet/StopCard"
import { useAnchoredStops } from "./useAnchoredStops"
import { useMapCamera } from "./useMapCamera"
import { useMapLayout } from "./useMapLayout"
import { useMapSelection } from "./useMapSelection"
import { useSearchAreaOffer } from "./useSearchAreaOffer"
import { useZoomGuard } from "./useZoomGuard"

/** Close enough that the stops around the bus have names. */
const BUS_RADIUS_METERS = 500

/**
 * The map tab. It shows the stops around the anchor, which is a point that the
 * rider chose or their own position, or else a route with its buses. The sheet
 * lists the same stops.
 */
export function MapScreen({
  client,
  tabBarHeight,
}: {
  client: TheBusClient
  tabBarHeight: number
}) {
  const layout = useMapLayout(tabBarHeight)
  const nearby = useAnchoredStops()
  const { anchor, setAnchor, locationStatus } = nearby
  const { mapRef, ...camera } = useMapCamera(layout, anchor)
  const searchArea = useSearchAreaOffer(anchor)
  const {
    selection,
    selectStop,
    selectNextStop,
    toggleBus,
    openBus,
    ...select
  } = useMapSelection()
  const { mode, stop: selectedStop, arrival } = selection
  const route = useRouteLayer(client, selection, anchor)
  const queries = useGtfsQueries()
  const { zoomEnabled, holdZoom } = useZoomGuard()

  const sheet = useRef<BottomSheet>(null)
  const [searching, setSearching] = useState(false)
  /** Where the rider held a finger, until they answer "Search here". */
  const [pending, setPending] = useState<Coords | null>(null)

  // Finding the rider

  const { riderAnchor } = nearby
  const frameRider = useEffectEvent((rider: Coords) => camera.frame(rider))
  useEffect(() => {
    if (riderAnchor !== null) frameRider(riderAnchor)
  }, [riderAnchor])

  const recenter = async () => {
    if (locationStatus === "denied") {
      // iOS only asks once. After that, it has to be turned on in Settings.
      await Linking.openSettings().catch(() => {})
      return
    }
    setPending(null)
    select.closeStop()
    await nearby.recenter()
  }

  // Taps on markers. Memoized, so that a marker only redraws if it changed.

  const onPressStop = useCallback(
    (stop: Stop, event: MarkerPressEvent) => {
      event.stopPropagation()
      holdZoom()
      selectStop(stop)
      sheet.current?.snapToIndex(HALF)
    },
    [holdZoom, selectStop],
  )
  const onPressBus = useCallback(
    (bus: BusOnMap, event: MarkerPressEvent) => {
      event.stopPropagation()
      holdZoom()
      toggleBus(bus.vehicle.number)
    },
    [holdZoom, toggleBus],
  )
  const onPressNextStop = useCallback(
    (stop: Stop, event: MarkerPressEvent) => {
      event.stopPropagation()
      holdZoom()
      selectNextStop(stop)
      sheet.current?.snapToIndex(HALF)
    },
    [holdZoom, selectNextStop],
  )

  // Going somewhere

  const selectListed = (stop: Stop) => {
    selectStop(stop)
    sheet.current?.snapToIndex(HALF)
    camera.panTo(coordsOf(stop), { sheetAt: HALF })
  }

  /** Also drops the pending pin, which was another way to say where to go. */
  const closeSearch = () => {
    setSearching(false)
    setPending(null)
  }

  const showRoute = ({ route_id }: RouteSummary) => {
    closeSearch()
    select.showRoute({ routeId: route_id })
  }

  /** Searches around a point, without moving the map there. */
  const searchAround = (center: Coords) => {
    setPending(null)
    select.closeStop()
    setAnchor(center)
  }

  const goToAddress = (address: Coords) => {
    closeSearch()
    select.showOnly(null)
    setAnchor(address)
    camera.frame(address)
  }

  const goToStop = (
    stop: Stop,
    choice: RouteChoice | null = null,
    awaitedTripId: string | null = null,
  ) => {
    closeSearch()
    select.showOnly(stop, choice, awaitedTripId)
    setAnchor(coordsOf(stop))
    sheet.current?.snapToIndex(HALF)
    camera.frame(coordsOf(stop), { sheetAt: HALF })
  }

  const answer = async (request: MapRequest) => {
    closeSearch()
    if (request.kind === "route") {
      select.showRoute({ routeId: request.routeId })
      return
    }
    const { stopId } = request
    const [stop] = stopId === null ? [] : await queries.stopsByIds([stopId])
    if (request.kind === "stop") {
      if (stop !== undefined) goToStop(stop)
      return
    }
    const { routeName, headsign, tripId } = request
    const choice = await findRoute(queries, { number: routeName, headsign })
    if (stop !== undefined) goToStop(stop, choice, tripId)
    else if (choice !== null) select.showRoute(choice)
  }
  // If the stop data can't be read, the sheet already says so.
  useMapRequests(request => void answer(request).catch(() => {}))

  // An arrival picked on the stop's card

  const selectArrival = async (picked: Arrival) => {
    select.selectArrival(picked)
    if (sameRoute(picked.route, route.route?.short_name ?? null)) return
    const choice = await findRoute(queries, {
      number: picked.route,
      headsign: picked.headsign,
    }).catch(() => null)
    if (choice !== null) select.showRouteOf(picked, choice)
  }

  const goToBus = useEffectEvent(({ vehicle }: BusOnMap) => {
    openBus(vehicle.number)
    // At full height the sheet would cover the bus.
    const sheetAt = Math.min(layout.detent, HALF)
    if (sheetAt !== layout.detent) sheet.current?.snapToIndex(sheetAt)
    camera.frame(vehicle.position, { radius: BUS_RADIUS_METERS, sheetAt })
  })
  const { arrivalBus } = route
  const wentToBusOf = useRef<string | null>(null)
  useEffect(() => {
    if (arrival === null) wentToBusOf.current = null
    // Only once, or the map would follow the bus on every update.
    if (arrival === null || wentToBusOf.current === arrival.id) return
    if (arrivalBus === null) return
    wentToBusOf.current = arrival.id
    goToBus(arrivalBus)
  }, [arrival, arrivalBus])

  // What to draw

  const pins = mode === null ? nearby.stops : uniqueStops(route.stops)
  const labels = placeLabels({
    stops: pins,
    buses: route.buses.map(({ vehicle }) => ({
      number: vehicle.number,
      ...vehicle.position,
    })),
    camera: camera.region,
    viewport: {
      width: layout.width,
      height: layout.height,
      visibleHeight: layout.height * layout.visibleAt(layout.detent),
    },
    selected: {
      stopId: selectedStop?.stop_id ?? null,
      busNumber: route.selectedBus?.vehicle.number ?? null,
      arrivalBusNumber: arrivalBus?.vehicle.number ?? null,
    },
  })
  const scale = scaleOf(camera.region)

  const notice = locationNotice(locationStatus)
  const tops = controlPositions(layout.topInset, {
    hasRoute: mode !== null,
    hasNotice: notice !== null,
  })

  return (
    <View style={styles.fill} onLayout={layout.onLayout}>
      {/* At full height, taps beside the sheet are meant for its backdrop. */}
      <View
        style={styles.fill}
        pointerEvents={layout.detent === FULL ? "none" : "auto"}
      >
        <MapView
          ref={mapRef}
          style={styles.fill}
          initialRegion={camera.initialRegion}
          onRegionChangeComplete={region => {
            camera.onSettled(region)
            searchArea.onSettled(region, layout.visibleAt(layout.detent))
          }}
          onMapReady={() => {
            if (locationStatus === "idle") void nearby.locate()
          }}
          onPress={() => {
            setPending(null)
            select.closeStopAndBus()
          }}
          onLongPress={({ nativeEvent: { coordinate } }: LongPressEvent) => {
            if (mode !== null) return
            setPending({ lat: coordinate.latitude, lon: coordinate.longitude })
          }}
          // Only moves the compass and Apple's legal label. It must not follow
          // the sheet, because changing it all the time makes the map jitter.
          mapPadding={{
            top: tops.compass - COMPASS_OFFSET.top,
            left: 0,
            right: EDGE - COMPASS_OFFSET.right,
            bottom: layout.detents[PEEK],
          }}
          zoomEnabled={zoomEnabled}
          showsUserLocation={nearby.isRiderKnown}
          showsMyLocationButton={false}
          toolbarEnabled={false}
        >
          <RouteLine line={route.line} />
          <RouteArrows line={route.line} heading={camera.heading} />
          {/* docs/map.md says why the buses come last, and explains their key. */}
          {pins.map(stop => (
            <StopMarker
              key={stop.stop_id}
              stop={stop}
              selected={stop.stop_id === selectedStop?.stop_id}
              label={labels.stops.get(stop.stop_id) ?? null}
              scale={scale}
              onPress={onPressStop}
            />
          ))}
          {route.buses.map(bus => (
            <BusMarker
              key={`${mode?.directionIndex}-${bus.vehicle.number}`}
              bus={bus}
              highlighted={bus === arrivalBus}
              selected={bus === route.selectedBus}
              label={labels.buses.get(bus.vehicle.number) ?? null}
              nextStop={bus === route.selectedBus ? route.nextStop : null}
              onPress={onPressBus}
              onPressNextStop={onPressNextStop}
            />
          ))}
          {pending === null ? null : (
            <PendingMarker
              at={pending}
              onPress={event => {
                event.stopPropagation()
                searchAround(pending)
                camera.panTo(pending)
              }}
            />
          )}
        </MapView>
      </View>

      <SearchBar top={tops.searchBar} onPress={() => setSearching(true)} />
      {mode === null ? null : (
        <RoutePill
          title={route.route === null ? "Route" : routeTitle(route.route)}
          top={tops.routePill}
          onClose={select.leaveRoute}
        />
      )}
      {notice === null ? null : (
        <LocationNotice text={notice} top={tops.notice} />
      )}
      <RecenterButton
        top={tops.buttons}
        label={
          locationStatus === "denied"
            ? "Turn on location in Settings"
            : "Center on my location"
        }
        onPress={recenter}
      />
      {searchArea.isOffered && mode === null ? (
        <SearchAreaButton
          top={tops.buttons}
          onPress={() => {
            const visible = layout.visibleAt(layout.detent)
            searchAround(visibleCenter(camera.region, visible))
          }}
        />
      ) : null}

      <MapSheet ref={sheet} layout={layout}>
        {selectedStop !== null ? (
          <StopCard
            stop={selectedStop}
            meters={distanceTo(selectedStop, anchor)}
            client={client}
            route={mode === null ? null : route.route}
            onBack={select.closeStop}
            onPressRoute={showRoute}
            onSelectArrival={
              mode === null ? undefined : picked => void selectArrival(picked)
            }
            selectedTripId={arrival?.tripId ?? null}
            awaitedTripId={selection.awaitedTripId}
            missingTripId={
              route.isArrivalBusMissing ? (arrival?.tripId ?? null) : null
            }
          />
        ) : mode !== null ? (
          <RouteStops
            layer={route}
            onSelect={selectListed}
            onFlip={select.flipRoute}
            onLeave={select.leaveRoute}
          />
        ) : (
          <NearbyStops
            stops={nearby.stops}
            status={nearby.status}
            onSelect={selectListed}
            onPressRoute={showRoute}
          />
        )}
      </MapSheet>

      {searching ? (
        <SearchOverlay
          tabBarOverlap={layout.tabBarOverlap}
          onClose={() => setSearching(false)}
          onSelectStop={goToStop}
          onSelectRoute={showRoute}
          onSelectAddress={goToAddress}
        />
      ) : null}
    </View>
  )
}

const coordsOf = ({ lat, lon }: Stop): Coords => ({ lat, lon })

/** Null if the anchor is the stop itself, because "0 m" says nothing. */
function distanceTo(stop: Stop, anchor: Coords): number | null {
  const meters = metersBetween(anchor, stop)
  return meters < 1 ? null : meters
}

/** A loop has the same stop twice, but it needs only one marker. */
function uniqueStops<S extends Stop>(stops: readonly S[]): readonly S[] {
  return [...new Map(stops.map(stop => [stop.stop_id, stop])).values()]
}

const styles = StyleSheet.create({ fill: { flex: 1 } })
