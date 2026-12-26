# Where the project is

What the next person, or the next session, has to know and can't see in the code
or in git. Replace what is no longer true instead of adding to it.

## Now

Two branches are ready. Neither is merged into `dev`.

| Branch            | What it is                                                        |
| ----------------- | ----------------------------------------------------------------- |
| `claude/refactor` | ESLint and Prettier, Expo SDK 58, bug fixes, a new structure, and new docs |
| `claude/sdk-59`   | The same with Expo SDK 59, for when Expo Go needs it              |

Truman tested `claude/refactor` on his phone in Expo Go, and everything looked
good. Expo Go in the App Store runs SDK 58 until SDK 59 is released, which is
planned for early January 2027. `claude/sdk-59` hasn't run on a phone.

**The app hasn't been built at GitHub with the new SDK.** Expo Go can't show
whether that works.

Since that test, favorites are saved by stop code, and a stop that isn't in the
newest schedule says when its last service is. Nobody has seen either on a phone.

The tables are now version 4. The app comes with a copy that is valid through
March 6, 2027, but **version 4 isn't published yet**, so "Check now" fails until
it is. Version 3 was published on December 25, 2026.

### Next

1. Push `claude/refactor`, and run "Publish GTFS data" from it.
2. Look at the favorites and at stop 55 on a phone.
3. Build the app from `claude/refactor`, and install it.
4. Merge `claude/refactor` into `dev`, and later `dev` into `main`. **Until `main`
   has it, the weekly schedule only publishes version 2**, which this app can't
   read, and GitHub can turn the schedule off again.
5. Bring `claude/sdk-59` up to date with `claude/refactor`.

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
