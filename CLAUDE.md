# CLAUDE.md

WhereDaBus is an unofficial app with live bus times for Oahu: React Native,
Expo, iOS 18 and newer.

@AGENTS.md
@ARCHITECTURE.md
@CONTRIBUTING.md

Read these when they are about what you are doing:

- `docs/map.md` before you change anything inside `<MapView>`, or the sheet
- `docs/api/README.md` before you change `data/thebus`. Don't read the PDFs again.
- `docs/legal.md` before you change where data or the attribution is shown
- `docs/backlog.md` for known problems, and decisions that are settled
- `docs/handoff.md` for where the project is right now

## Rules

- **Never push to `main` or merge into it without Truman's permission**, every
  time. Work goes to `dev` or to a branch of its own.
- Commit as often as you like, but push when a task is done, not after each fix.
- Before you push, run `npm test`, `npm run test:scripts`, `npm run typecheck`,
  `npm run lint` and `npm run format:check`. After changing packages, also run
  `npm ci`: it refuses conflicts that `npm install` lets through.
- Never display, log or save the driver's number that comes with every bus.
- Don't run `npm run build:gtfs` and commit the result. The app updates its data
  itself. The exception is a change to the tables: then `SCHEMA_VERSION` and
  `assets/db/gtfs.db` have to change in the same commit.
- Builds for the phone are unsigned. Don't add signing to the workflow.
- Truman starts the dev server. Don't run `npm start`.
- **How the app looks and feels is up to Truman.** Get it working well, and leave
  sizes, distances and colors as they are unless you are asked.
- The crash in `docs/map.md` is not being worked on. Ask before you start.

## Working here

- Development is on Windows, without a Mac, a simulator or a paid Apple account.
  Nobody can see the app until Truman opens it on a phone. Always say which of
  the two you did: "I saw it work" or "it should work".
- Before something bigger, talk about the design first. Truman likes to be
  questioned about it, and decides more easily once the mechanism is clear.
  Explain it concretely, with files.
- Describe the problem before you fix it, and reproduce it. Reading the source of
  a native library isn't proof. In this project, it was wrong six times.
- Don't commit screenshots of the map. This repository is public, and they show
  where the phone was.
