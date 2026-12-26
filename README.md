# Where Da Bus

An unofficial real-time bus tracking app for Oahu, replacing the recently deprecated Da Bus app. Built with [Expo](https://expo.dev) and [React Native](https://reactnative.dev), on [TheBus](https://www.thebus.org)' public [Web Services API](https://api.thebus.org).

## Purpose

This is a personal project that serves a few of my own interests:
- Replace the old Da Bus app with a new version catered to my own UI/UX preferences.
- Pick up Expo and React Native, which I've been meaning to do for a while.
- Learn ~~vibe-coding~~, er, I mean, *agentic engineering* with Claude Code.
  - I don't believe one should use AI to entirely replace coding, but I *do* believe that it is possible to do real engineering work with AI, and that it takes real skill to do so. I do not claim to understand every line of code in this project, though I have personally overseen every major architectural/design decision and tried to make each one as informed as I could.

I will not be officially publishing this app, but if you would like to build it for yourself, [register for an API key](https://api.thebus.org/NewAccount/), build the application, and sideload it using a sideloader like [SideStore](https://sidestore.io). Keep in mind I built this project with a minimum iOS version of 18 in mind (this is the last iOS my iPhone XR supports).

### Sideloading

These are basic instructions for how I've been sideloading it on my phone with a Windows machine. More details about the process are in [docs/sideloading.md](docs/sideloading.md), and SideStore's own [installation guide](https://docs.sidestore.io/docs/installation/install) is the authority whenever the two disagree.

#### Setup
1. Get an api key from [api.thebus.org](https://api.thebus.org/NewAccount/).
1. Install and setup [SideStore](https://sidestore.io) on your phone. Roughly, the instructions are:
    - Install [iloader](https://github.com/nab138/iloader) on your computer.
    - Turn on developer mode on your phone.
    - Install and turn on LocalDevVPN on your phone.
    - Use iloader to install the SideStore app on your phone.
1. Install Itunes and connect your phone.

#### Installing the .ipa
1. Get the .ipa file on your phone. There are a few ways to do this, but the easiest I've found is:
    - Itunes &rarr; File Sharing &rarr; SideStore &rarr; drag and drop the .ipa &rarr; link and sync.
1. Make sure LocalDevVPN is turned on, as well as developer mode.
1. Install the .ipa with SideStore on your phone.
1. Launch the app, paste your key, and you're in!
1. Resign the app (and SideStore) every 7 days. You don't need the computer to do this, only need LocalDevVPN on.

## Features

- **A map of the stops around you**, which is the home screen. Hold a finger anywhere on the island to see what's running there, so you can check service somewhere unfamiliar before you leave the house.
- **Stops near you**, sorted by distance. This is the whole reason the app exists — Google Maps won't show you anything until you give it a destination, and Apple Maps is too shallow to be useful at a stop.
- **Search** across stop names, the number printed on the physical stop sign, route numbers, and Oahu addresses — one box, and it works out which kind of answer you meant.
- **Favorites**, for the stops you actually use.
- **Live arrivals** for any stop, in one chronological list sectioned by direction, the way Da Bus did it.
- **An honest distinction between a real GPS estimate and a schedule guess.** Roughly 96% of what the API returns is the latter, and labelling those as live times is how a transit app earns your distrust at a stop at night.
- **Routes drawn on the map.** Pick a route and the map draws the road it actually follows, that route's stops as its pins, and the buses driving it right now — each labelled with its fleet number and how long ago it reported. One direction at a time, and the map stays in route mode until you close it.
- **Route detail** — every stop a route serves, in order, entirely offline.
- **Light, dark and automatic theming.**
- **Stop data that keeps itself current.** A copy ships with the app as a floor, and a fresher one is fetched in the background when the published feed changes, so the data doesn't go stale between builds.
- **Error states that tell you the truth.** "No buses coming" and "couldn't reach the API" never look alike, and a spinner never replaces times you already had. It shows you the stale ones with an age instead.

## How it works

**There are two sources of data, and they never mix.** Arrival times and the positions of buses come from the live API, always. Stops, routes and the lines on the map come from Oahu's [GTFS](https://gtfs.org) feed, baked into a small SQLite file. The feed has a timetable too, but it's often months old, so the app never shows it.

That means the app is useful with no network at all: the map draws, the stops are there, and a route's stops read fine offline. Only the times go missing, and the app says so instead of showing a spinner forever.

**The database builds itself.** Every Monday, [a workflow](.github/workflows/gtfs-data.yml) looks for a new feed, builds a new database and publishes it. The app downloads that after launch, checks it, and opens it the next time it starts. The one in the repo is only there for the first launch, or for when any of that goes wrong.

**The API key is yours.** The app asks for it once and keeps it in the keychain. There is none in the build, so there's nothing to extract, and nobody shares a quota.

[ARCHITECTURE.md](ARCHITECTURE.md) has the rest.

## Development

```bash
npm ci
npm start   # scan the code with your phone, and it opens in Expo Go
```

That's all you need: the app asks for the API key itself. I develop on Windows with no Mac, so the builds for the phone happen [at GitHub](.github/workflows/ios-ipa.yml) and come out unsigned. SideStore then signs them on the phone, with a free Apple ID.

| If you want to…                      | Read                                         |
| ------------------------------------ | -------------------------------------------- |
| find your way around the code        | [ARCHITECTURE.md](ARCHITECTURE.md)           |
| change something                     | [CONTRIBUTING.md](CONTRIBUTING.md)           |
| change the map                       | [docs/map.md](docs/map.md)                   |
| know how the live API really behaves | [docs/api/README.md](docs/api/README.md)     |
| install it on a phone                | [docs/sideloading.md](docs/sideloading.md)   |
| know what doesn't work yet           | [docs/backlog.md](docs/backlog.md)           |

## License

The source code is MIT licensed — see [LICENSE](LICENSE). Do what you like with it.

The transit data is a different matter, and its terms are not mine to relax. Route and arrival data is used by permission of Oahu Transit Services, under a limited licence they can **revoke at any time**, and is provided **as is** with no warranty of any kind ([more about the terms](docs/legal.md)). If you build this yourself you register for your own key and take those terms on directly. The app carries this attribution wherever it displays their data, as the terms require:

> Route and arrival data provided by permission of Oahu Transit Services, Inc

This is an unofficial app. Not affiliated with or endorsed by Oahu Transit Services, Inc.

\* OTS and HEA are registered trademarks of Oahu Transit Services, Inc. All rights reserved.
