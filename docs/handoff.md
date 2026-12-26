# Where the project is

What the next person, or the next session, has to know and can't see in the code
or in git. Replace what is no longer true instead of adding to it.

## Now

The refactor is merged into `dev`: ESLint and Prettier, Expo SDK 58, bug fixes, a
new structure and new docs. Truman tested it as an installed app, built at GitHub,
and it looked good. `main` still has the version before it.

After that build, `dev` got route lists that switch with the schedule. Nobody has
seen those on a phone.

`claude/sdk-59` is the refactor with Expo SDK 59, for when Expo Go needs it, which
is planned for early January 2027. It lacks everything since December 25, 2026, and
hasn't run on a phone.

**Version 4 of the stop data isn't published yet**, so "Check now" fails. The app
comes with a copy that is valid through March 6, 2027. The build that Truman tested
also calls its tables version 4, but can't read the dates of the route lists. So
install a newer build before publishing.

### Next

1. Build the app from `dev`, install it, and look at route 307 and route 2.
2. Run "Publish GTFS data" from `dev`.
3. Merge `dev` into `main`. **Until then, the weekly schedule only publishes
   version 2**, which this app can't read.
4. Bring `claude/sdk-59` up to date with `dev`.
5. Design the app around trips. See the
   [backlog](backlog.md#redesign-the-app-around-trips).

## Knobs for Truman

These only change how the app feels:

| What                                      | Where                                    |
| ----------------------------------------- | ---------------------------------------- |
| How far to drag the sheet                 | `DRAG_THRESHOLD` in `MapSheet.tsx`       |
| The distance between arrows on a route    | `SPACING_METERS` in `arrows.ts`          |
| How far to move before "Search this area" | `FAR` in `useSearchAreaOffer.ts`         |
| When a bus counts as late or early        | `adherence.ts`                           |
| How many names the map shows              | `labels.ts`                              |

## Older documents

`docs/archive` has the plans and test notes from when the app was built. They say
why things are the way they are, but not how they are now.
