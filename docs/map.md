# The map

What you have to know before changing anything inside `<MapView>`. All of this
was found out on a phone. None of it shows up in a test.

The app uses [react-native-maps](https://github.com/react-native-maps/react-native-maps)
with Apple Maps, because Google Maps would need a key and isn't in Expo Go.

## What is inside the map must not come and go

`react-native-maps` takes the children of `<MapView>` and gives them to Apple
Maps. React doesn't know about that. If it then inserts a child at a position
that no longer exists, **the app crashes**, without a JavaScript error:

```
SIGABRT  -[__NSArrayM insertObject:atIndex:]
         -[AIRMap insertReactSubview:atIndex:]
         TelemetryController::pullTransaction
```

So the tree changes as little as possible:

- **Nothing mounts or unmounts inside a marker.** Labels, popups and each line
  of a popup are always there, and hidden with `opacity`. When a label mounted
  inside a marker, the marker jumped to the corner of the screen.
- **The line and the arrows of a route are always mounted.** Only their
  coordinates and opacity change. That is why their keys are indexes.
- **Buses come last.** Leaving a route removes the buses and replaces the stops
  at once. If the buses came first, the position of every stop would change too.
- **The key of a bus contains the direction**, so that turning the route around
  mounts new ones. Otherwise the old ones ended up below the stops, and after
  another turn they disappeared.
- **One marker per stop.** Some routes serve a stop twice, and two children with
  the same key are as bad as a wrong position.
- **One change of route at a time.** It replaces nearly every marker, and a
  second one while the first is still landing reliably crashed the app.
  `useMapSelection` therefore waits until 350 ms after the last one. It ignores
  a turn in the meantime, because two of them would lead back to the start.
- The "Search here" pin is the exception. It mounts when it is needed, but never
  while the map shows a route.

### The crash still happens sometimes

It is rare, and the cause isn't known. It has also happened while just moving
the map. If you see it, write down right away **what was on the map** and **what
you did last**. The report is on the phone, under Settings → Privacy & Security
→ Analytics & Improvements → Analytics Data. Its name starts with `Expo Go` or
`WhereDaBus`.

These were ruled out as the only cause: a `zIndex` on markers, duplicate keys,
and two changes at once. Logging doesn't help, because the crash also swallows the
last lines.

## Tapping

- **The size of a marker's box is where it can be tapped.** All boxes have the
  same fixed size, and labels are placed outside of them with
  `position: "absolute"`. Otherwise a label would take the taps of the stop below
  it. A box that changes its height would also move the marker.
- Only the box of a selected bus grows, on both sides, so that its popup can be
  tapped.
- **`event.stopPropagation()`** on every tap of a marker. Otherwise the map gets
  the tap too, and deselects what was just selected.
- **Two quick taps on markers zoom the map**, and Apple Maps can't turn that
  off. `useZoomGuard` stops all zooming for a moment after each tap.
- Markers have no `title`. It would open a bubble of Apple's, which the app
  can't see or close. They have an `accessibilityLabel` instead.

## What only works on Google Maps

Look for `@platform iOS: Google Maps only` in the types before you use a prop.
About a third have it, and they do nothing here. For example:

| Prop                | Instead                                                               |
| ------------------- | --------------------------------------------------------------------- |
| `rotation`          | Rotate the view inside the marker. It doesn't turn with the map, so subtract the heading. |
| `tappable`          | There is nothing. The marker on top always gets the tap.              |
| `tracksViewChanges` | Not needed. Markers always redraw.                                    |
| `zoomTapEnabled`    | `useZoomGuard`                                                        |

- **`mapPadding`** only moves the compass and Apple's legal label. It doesn't
  move the center, so `region.ts` calculates where the visible part is.
- **`zIndex`** is needed, or the order of the markers is random. Each kind of
  marker has one number in `layers.ts`, and it never changes.

## Labels

`labels.ts` decides which names are shown. They must not overlap, and there are
only a few at a time. It calculates them when the map has stopped moving, never
while it moves. Zoomed out, stops become dots without names.

## Buses

One request returns every bus that TheBus has ever had: about 1,200, of which
fewer than 250 are on the road. **The others look real**, with positions on Oahu
that can be years old. `fleet.ts` leaves out the ones that stopped reporting.

A bus doesn't say which way it is going, only what its headsign says. The
database knows the headsigns of each direction, and there can be several.
Buses with an unknown headsign are drawn in both directions, and so are those of
a few routes that use the same headsign both ways.

Never draw a route by connecting its stops. On express routes, that line goes
through the ocean. If there is no line, draw none.

## The sheet

It has three heights: the smallest shows its first row, the middle one half of
the screen, and the largest nearly all. They are measured, because on some
versions the screen ends above the tab bar and on others behind it.

- Everything in the sheet needs a height. At first, `@gorhom/bottom-sheet`
  doesn't limit its content, and then a list can't be scrolled to its end. That
  is why `MapSheet` has both `flex: 1` and a `maxHeight`, and lists have
  `flex: 1`.
- At full height, the map gets no taps. They are meant for the backdrop.
