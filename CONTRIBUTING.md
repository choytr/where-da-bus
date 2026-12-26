# Contributing

## Setting up

You need [Node](https://nodejs.org) 22, and an iPhone with
[Expo Go](https://expo.dev/go). No Mac.

```bash
npm ci
git config blame.ignoreRevsFile .git-blame-ignore-revs   # skips commits that only format
npm start                                                # scan the code with the phone
```

The app asks for an API key when it starts. Get one for free at
<https://api.thebus.org/NewAccount/>.

## Commands

| Command                | What it does                                                        |
| ---------------------- | ------------------------------------------------------------------- |
| `npm start`            | Runs the app in Expo Go                                             |
| `npm test`             | Tests of the app, with Jest                                         |
| `npm run test:scripts` | Tests of the database: the script that builds it, and the queries   |
| `npm run typecheck`    | TypeScript                                                          |
| `npm run lint`         | ESLint                                                              |
| `npm run format`       | Formats everything with Prettier                                    |
| `npm run build:gtfs`   | Builds the database. Only needed after changing its tables.         |

There are two kinds of tests because the database is easiest to test in Node,
against the real file. A change in `data/gtfs` needs both.

## Branches

Work goes to `dev`, and every push there runs the checks. `main` is what gets
built for the phone, by [a Mac at GitHub](.github/workflows/ios-ipa.yml).
[docs/sideloading.md](docs/sideloading.md) explains how to install that.

## Packages

- Add them with `npx expo install <package>`, not with `npm install`. Expo then
  picks the version that fits.
- Never run `npm audit fix --force`. It replaces Expo with another version.
- Prefer packages that are [part of Expo Go](https://docs.expo.dev/versions/latest/).
  With any other native package, the app no longer runs in Expo Go, and every
  change has to be built at GitHub first.
- Expo Go only runs the newest version of Expo, so the app has to follow along.
- `react-dom` isn't used, but expo-router wants it. It has to have the same
  version as `react`, or `npm ci` fails.

`ios/` and `android/` are generated. Native settings are in `app.json`.

## Style

Prettier and ESLint take care of most of it. Apart from that:

- **No type assertions** (`as`, `!`). Check the value, or fix the type. ESLint
  finds them.
- **Names over comments.** If code needs explaining, first try to split it up
  or to rename something.
- **Only styles come after a component.** Its helpers go above it, or into
  another file. ESLint checks that.
- **Use `schedule` and `repeat`** from `lib/schedule.ts`, not `setTimeout`.

### Comments

1. Say how the code is, not how it used to be. History is in git.
2. No dates, people or task numbers.
3. Only say what the code can't: units, traps of the platform, and what has to
   stay true for the code to work.
4. At most three lines. If it takes more, put it in `docs/` and link to it.
5. Explain a trap in one place.

## Tests

Test what a person sees and does, not how it is done. `testing/` has what most
tests need:

| File                       | What it has                                                         |
| -------------------------- | ------------------------------------------------------------------- |
| `screen`                   | Renders a screen with a theme and safe areas, and presses by label  |
| `mapScreen`, `map`         | The map screen, and what a native map would do: move, tap, press    |
| `gtfs`, `thebus`           | Made-up stops, routes, arrivals and buses, and a client             |
| `location`, `keyStorage`, `appState`, `rowMenu` | The parts of the phone                         |
| `deferred`                 | A promise that the test settles, to see what is on screen meanwhile |

The files in `__mocks__` replace native modules. Jest uses them by itself for
packages, and after `jest.mock(…)` for our own files.

A few things about [Testing Library](https://callstack.github.io/react-native-testing-library/)
that fail without a useful message:

- **Always `await`** `render`, `rerender`, `unmount` and `fireEvent`. ESLint
  finds the ones you forget.
- With fake timers, use `await act(async () => jest.advanceTimersByTime(ms))`.
- If only one test in a file has fake timers, leave `setImmediate`,
  `queueMicrotask` and `nextTick` real with `doNotFake`. Otherwise the test
  after it hangs.
- Never use `react-native-safe-area-context/jest/mock`. The app needs a
  `SafeAreaProvider`, and that mock hides it when there is none.

No test sees what a phone does with the map, the sheet or the keyboard. After
changing those, look at them on a phone.
