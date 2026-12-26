# Where the project is

What the next person, or the next session, has to know and can't see in the code
or in git. Replace what is no longer true instead of adding to it.

## Now

`main` and `dev` have the refactor: ESLint and Prettier, Expo SDK 58, bug fixes, a
new structure and new docs. They also have favorites by stop code, and route lists
that switch with the schedule. Truman tested that as an installed app.

`claude/sdk-59` is `dev` with Expo SDK 59, which is a beta until early January
2027. The tests pass and the app bundles, and none of the breaking changes in the
[release notes](https://expo.dev/changelog/sdk-59-beta) are about something it
uses. It hasn't been built at GitHub, and hasn't run on a phone.

**Don't merge it before Expo Go in the App Store has SDK 59**, or the app no longer
runs in Expo Go. After that, it has to be merged for the same reason. The installed
app doesn't depend on Expo Go.

Version 4 of the stop data was published from `dev` on December 25, 2026, and is
valid through March 6, 2027. Any change to its tables now needs version 5.

### Next

1. Build `claude/sdk-59` at GitHub, and look at the map, the sheet, the keyboard
   and the location in it.
2. When Expo Go has SDK 59, run `npx expo install expo@latest --fix` on that
   branch, and merge it into `dev`.
3. Design the app around trips. See the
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
