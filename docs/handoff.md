# Where the project is

What the next person, or the next session, has to know and can't see in the code
or in git. Replace what is no longer true instead of adding to it.

## Now

Two branches wait for a review and a test on a phone. Neither is merged into
`dev`.

| Branch            | What it is                                                        |
| ----------------- | ----------------------------------------------------------------- |
| `claude/refactor` | ESLint and Prettier, Expo SDK 58, bug fixes, a new structure, and new docs |
| `claude/sdk-59`   | The same with Expo SDK 59, for when Expo Go needs it              |

Expo Go in the App Store runs SDK 58 until SDK 59 is released, which is planned
for early January 2027. So test `claude/refactor` first.

**All checks pass, but none of this has run on a phone.** Nor has the app been
built at GitHub with the new SDK.

### What to look at on the phone

1. **The map**: open it, move it, tap stops, search (also for "hoopili"). Do names
   appear when you zoom in, and disappear when you zoom out?
2. **The sheet** at all three heights. Does the list scroll to its end? Is the
   attribution above the tab bar?
3. **A route**: open one, turn it around quickly a few times, then close it. Are
   the arrows pointing along the line, and also when the map is rotated?
4. **A bus**: tap one, then the next stop in its popup.
5. **From an arrival to the map**: hold a finger on an arrival.
6. **Dark mode**, the settings, and changing the key.
7. **VoiceOver**, if you like: on a stop or an arrival, swiping up or down should
   offer what holding a finger on it does.
8. **The compass**. Its place depends on two measured numbers, `COMPASS_OFFSET`
   in `positions.ts`. A new SDK can move it.

### Then

1. **Turn the "Publish GTFS data" workflow on again**, under Actions at GitHub. It
   turned itself off in October, and the stop data ended on December 5, 2026.
2. **Then run it once from `claude/refactor`**: "Run workflow", and choose that
   branch. The app reads version 3 of the tables, but `main` still publishes
   version 2, so the schedule alone doesn't help this app yet.
3. Merge `claude/refactor` into `dev`, and later `dev` into `main`. From then on,
   the schedule publishes version 3.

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
