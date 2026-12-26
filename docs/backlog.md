# Backlog

What doesn't work yet, or could be better, and was left for later on purpose.
Delete an entry when it is done. Whatever an entry says about the *cause* may be
a guess, so check it first.

## Redesign the app around trips

Truman wants this, and it changes the whole app, so start with the design.

In the old DaBus2 app, an arrival of route 6 didn't lead to "route 6" on the map.
It showed the trip that this one bus makes to get to the stop. A route isn't one
thing: its buses take different ways during the day, under different signs.

Now, a tap on an arrival selects its route. The line is already the one of that
bus, but the stops are those of the longest trip in that direction, and the other
buses of the route are there too. So the line and the stops can disagree.

What the data allows, from the feed that is valid from November 22, 2026:

- Each arrival has the id of its line, and there are only 554 lines. 467 of them
  always have the same stops, and the others have up to five different lists.
- A list of stops for every line would be about 32,000 rows, instead of the
  18,450 in `route_stops` now.
- One list for each sign isn't enough: it still leaves out stops in 22 of 236
  directions, because branches can have the same sign.

To decide: what a route's own page shows, and what the map shows when a rider
picks a route instead of an arrival. That includes the
[routes with branches](#bugs).

## Bugs

- **A favorite disappears when its stop leaves the feed.** A stop without service
  stays in the feed for one more schedule, and then it is gone. The favorite is
  still saved, and shows again if the stop comes back. To show it meanwhile, its
  name would have to be saved too.
- **A route with branches only shows one of them.** Its stops and its line come
  from the longest trip of each direction, because the feed only has trips. In the
  schedule from December 6, 2026, that leaves out stops in 37 of 236 directions,
  and ten or more in 12: 88A, 83, 40, 54, 14, 47 and 2. The most common trip would
  cut off the ends of some routes, and all stops in one list would mix the
  branches. Talk about the design first.
- **The map crashes sometimes.** [docs/map.md](map.md#the-crash-still-happens-sometimes)
  has everything known about it. Truman decided not to look into it for now.
- **A number as an address finds something unrelated.** "2469" gives a street
  number that isn't 2469. The app asks "Did you mean…?" first, so this is
  accepted. Don't reject numbers: zip codes work.
- **Buses of a few routes are drawn in both directions**, because these routes use
  the same headsign both ways: 6, 7, 8, 14, 51, 52, 53, 54, 123, 444, 521 and 535
  (these are ids). The nearest line could tell them apart.

## Could be better

- **"On time" is said of a bus that is up to five minutes late.** That was fine
  for the color of the ring, but in words it may be too much. "Roughly on time"?
- **Suggestions while typing an address** need a native package that isn't in
  Expo Go. iOS alone only finds complete addresses, one at a time.
- **The app doesn't show TheBus's alerts.** Their website has
  [closed stops and detours](https://www.thebus.org/Updates/ServiceDisruption.asp),
  with stop numbers and dates, and
  [notices of changes](https://www.thebus.org/RiderAlerts_Listing.asp), which often
  say what to use instead. A link would be the simplest. To show them at a stop,
  the app would have to read web pages written for people, and it isn't clear
  that the [terms](legal.md) allow using their text. Old notices get deleted.
- **The map could follow a selected bus.** Not now, because it would work against
  the camera that shows the whole route.
- **There is no "Try again" when the app can't open its data.** It says to restart
  the app, which does the same.
- **Pinching right after tapping a marker does nothing** for a third of a second.
  See `useZoomGuard`.

## Data

- **Nobody is told when the data gets old.** The settings of the app show it, and
  that is all. The workflow could fail when the feed has ended, because GitHub
  sends an email about that.
- **Workflows only run on a schedule from `main`.** After a change to the tables,
  the new version is only published once `main` has it.
- **The database is published for the first version of the app too**, which reads
  `manifest.json`. That can stop once nobody has it any more: delete
  `downgradeToV1` in `publish.mjs`.
- Old databases stay in the release. They are about 1 MB a week, and can be
  deleted by hand, except those that a manifest names.

## Settled

- The arrivals screen says "Arrivals" at the top, not the name of the stop. The
  name is right below it.
- Lateness isn't shown on arrivals. Only one in 25 has a bus, so most couldn't
  have it.
- Tapping a marker doesn't move the map, but tapping a stop in the list does.
- The search doesn't guess what kind of thing you typed. 73 routes have the same
  number as a stop.
- The app can't read the feed by itself. It would take 964 MB of memory, and iOS
  closes the app long before that.
- There is a GTFS-Realtime feed, but it needs a key too, from another company.
