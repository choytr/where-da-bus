# Architecture

How the app is put together, and where to look for what. For running it and
changing it, see [CONTRIBUTING.md](CONTRIBUTING.md).

## The main idea

There are two sources of data, and they never mix:

|          | Stop data                                    | Live data                              |
| -------- | -------------------------------------------- | -------------------------------------- |
| What     | Stops, routes, the lines of routes on a map  | Arrival times, positions of buses      |
| From     | Oahu's [GTFS](https://gtfs.org) feed         | TheBus's API                           |
| Lives in | A SQLite database on the phone               | Memory, for 30 seconds                 |
| Code     | [`data/gtfs`](data/gtfs)                     | [`data/thebus`](data/thebus)           |
| Offline  | Works                                        | Keeps the last times, with their age   |

The feed also has a timetable, but the app never shows it: the feed is often
months old. Every time on screen comes from the live API.

## Directories

```
app/          One small file per screen. The path of the file is the URL.
AppShell.tsx  What every screen needs: theme, API key, database, error screens.
features/     A folder for each topic, with its screens and hooks.
components/   What several screens use.
data/         Everything that is read from or written to somewhere.
lib/          Hooks and functions that know nothing about buses.
testing/      What several tests use.
scripts/      Builds the database. Runs in Node, not in the app.
```

Imports go down this list, never up: `features` can use `data`, but not the
other way around. ESLint checks that. Tests are in a `__tests__` folder next to what they test,
except the ones for `app/`, because every file in there becomes a screen.

## Starting up

`AppShell` wraps the navigator in this order:

1. `ThemeProvider` loads light, dark or automatic.
2. `TheBusProvider` loads the API key from the keychain, and creates the client.
3. `KeyGate` asks for a key if there is none. No screen exists without a key,
   so no screen has to handle that.
4. `GtfsProvider` opens the database, and looks for a newer one.

Around these are error boundaries. Which of them catches an error decides what
the rider reads: only a database that can't be opened may say to reinstall.

## Live data

`TheBusClient` ([client.ts](data/thebus/client.ts)) is the only thing that talks
to the API. It returns a reply or a failure, and never throws. The raw replies
are strange, so [parseArrivals.ts](data/thebus/parseArrivals.ts) and
[parseVehicles.ts](data/thebus/parseVehicles.ts) turn them into proper types.
[docs/api/README.md](docs/api/README.md) has everything known about them.

Screens use `useLiveData`, which loads again every minute or two, and stops
while the app is in the background. It always gives three things: the latest
reply, whether it is still loading, and what went wrong last. **A failure never
replaces times that are already on screen.** They stay, with their age.

"No buses are coming" and "The bus service can't be reached" must never look
alike. A refused API key is a third case, because only a new key fixes it.

## Stop data

`scripts/build-gtfs` turns 88 MB of feed into a database of about 1.5 MB. The
app comes with one, in `assets/db`, and downloads newer ones by itself:

```mermaid
flowchart LR
  feed["Oahu's GTFS feed"] -->|every Monday| action["gtfs-data.yml"]
  action -->|if it changed| release["Release 'data':<br/>database and manifest"]
  release -->|after every launch| app["The app"]
  bundled["assets/db/gtfs.db"] -->|until then| app
```

[update.ts](data/gtfs/update/update.ts) compares the manifest with the database
in use. It checks a download's hash, version and row counts before it accepts
it, and the app opens it at the next launch. If anything goes wrong, the app
keeps the database it has.

- [`schema.ts`](data/gtfs/schema.ts) has the version of the tables. It is part
  of the file names in the release, so an app never downloads tables that it
  can't read.
- [`sql.ts`](data/gtfs/sql.ts) has the queries, and
  [`queries.ts`](data/gtfs/queries.ts) runs them and checks the rows.
- Node runs `schema.ts`, `searchTerms.ts`, `sql.ts` and `polyline.ts` directly,
  so these can only import types. The `package.json` in `data/gtfs` makes that
  possible.

Screens read the database with `useQuery`, which has the same three parts as
`useLiveData`: the latest result, loading, and failed.

**A feed can have two schedules**, one after the other. A route then has a list of
stops and a line for each, with the day it starts in `valid_from`, and the app
takes the ones for today.

**Route ids are not route numbers.** Route 14 has the id `13`, and the id `40`
is route C. Live data has numbers, the database has both. `findRoute` and
`sameRoute` are there to translate.

## The map

`MapScreen` is the largest part of the app. It puts together:

| Piece                                                  | What it does                                                                         |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| [useMapSelection](features/map/useMapSelection.ts)     | What is chosen: a stop, a route, a direction, an arrival or a bus. The rules are in [selection.ts](features/map/selection.ts), as plain functions. |
| [useAnchoredStops](features/map/useAnchoredStops.ts)   | The point that the rider is interested in, and the stops around it.                  |
| [useRouteLayer](features/map/route/useRouteLayer.ts)   | Everything about the chosen route: line, stops, buses.                               |
| [useMapCamera](features/map/useMapCamera.ts)           | Moves the map, so that things end up in the part that the sheet doesn't cover.       |
| [useMapLayout](features/map/useMapLayout.ts)           | The heights of the sheet.                                                            |

All changes of route go through `useMapSelection`, because two of them at once
crash the map. **Read [docs/map.md](docs/map.md) before changing anything
inside `<MapView>`.**

Other screens show something on the map with `showOnMap`, which leaves a
request that the map picks up.
