# TheBus's API

How the API really behaves. The PDFs in this folder describe it too, but they are
from 2016 and wrong in places. What is written here was tried with the live API
in August 2026, unless it says otherwise. Numbers in brackets say how many
replies a claim is based on.

- [The basics](#the-basics)
- [Arrivals at a stop](#arrivals-at-a-stop)
- [Buses](#buses)
- [Errors](#errors)
- [Traps](#traps)
- [What we don't know](#what-we-dont-know)

## The basics

|             |                                                                          |
| ----------- | ------------------------------------------------------------------------ |
| Address     | `https://api.thebus.org`. The PDFs say `http`, but iOS blocks that.      |
| Certificate | For `*.thebus.org`. Valid until April 2027.                              |
| Key         | `?key=<AppID>`, [free](https://api.thebus.org/NewAccount/)               |
| Limit       | 250,000 requests a day for each key. An open stop makes 1,440.           |
| Expiry      | A key that isn't used for 6 months is deleted                            |

| Endpoint         | Used for                                                        |
| ---------------- | --------------------------------------------------------------- |
| `/arrivalsJSON/` | The next buses at a stop                                        |
| `/vehicle/`      | The positions of all buses. XML only: `/vehicleJSON/` is a 404. |
| `/routeJSON/`    | Not used. The app has its own database of routes.               |

**All of it is up to two minutes old.** Buses report once a minute, and TheBus
collects the reports once a minute. That is why the app always shows an age.

Some requests are never answered (about 1 in 60), so every request needs a time
limit and a second attempt.

### Reading the PDFs

Most tools find no text in them. This does:

```bash
node scripts/pdf-text.mjs docs/api/arrivalsJSON.pdf | tr -d '\n'
```

## Arrivals at a stop

```
https://api.thebus.org/arrivalsJSON/?key=<AppID>&stop=<number on the sign>
```

```json
{
  "stop": "45",
  "timestamp": "12/20/2022 11:29:59 AM",
  "arrivals": [
    {
      "id": "1583780421",
      "trip": "4422635",
      "route": "54",
      "headsign": "LOWER PEARL CITY",
      "direction": "Westbound",
      "vehicle": "???",
      "estimated": "0",
      "stopTime": "11:32 AM",
      "date": "12/20/2022",
      "longitude": "0",
      "latitude": "0",
      "shape": "540232",
      "canceled": "0"
    }
  ]
}
```

| Field                   | Meaning                                                                   |
| ----------------------- | ------------------------------------------------------------------------- |
| `estimated`             | `"1"` if the time comes from the bus's GPS. Anything else is a timetable. |
| `vehicle`               | The number of the bus, or `"???"` if it isn't known                       |
| `latitude`, `longitude` | Where the bus is, or `"0"` if it isn't known                              |
| `shape`                 | The line it follows, with the same id as in the GTFS feed                 |
| `headsign`              | The same text as in the GTFS feed, letter for letter                      |
| `canceled`              | `"1"` if canceled, `"-1"` if it was canceled and now runs after all       |
| `route`                 | The number on the bus, which isn't the id of the route in the GTFS feed   |

- **`estimated` is usually `"2"`**, which isn't in the PDFs (96% of 1,269, at
  10 pm). Only `"1"` is live, and only then are the bus and its position known.
- There are never more than 25 arrivals, sorted by time. At a busy stop, that is
  about two and a half hours.
- They can be after midnight, so always read `date` and `stopTime` together.

## Buses

```
https://api.thebus.org/vehicle/?key=<AppID>
```

```xml
<vehicles>
<timestamp>8/1/2026 10:07:17 PM</timestamp>
<vehicle><number>252</number><trip>5333993</trip><driver>48170</driver>
<latitude>21.30397</latitude><longitude>-157.8496</longitude>
<adherence>4</adherence><last_message>8/1/2026 10:07:02 PM</last_message>
<route_short_name>1</route_short_name>
<headsign>KAHAUIKI KALIHI TRANSIT CNTR SKYLINE STN</headsign></vehicle>
</vehicles>
```

Without `num`, it returns every bus. It isn't in the PDFs, and it is the only way
to get all positions. Nothing else filters: `?route=1` returns all of them too.

- **`driver` is the employee number of a person.** Never read it.
- **Most buses in the reply are long gone** (of 1,204, only 235 had reported in
  the last 15 minutes, on a Sunday around noon). The others have positions that
  look real, and can be years old. Only `last_message` tells them apart. A bus
  has either just reported, or not for hours.
- `route_short_name` can be the text `"null"`, even for a bus on the road, and
  `trip` can be `"null_trip"`.
- The same bus can be in the reply twice.
- `adherence` is in minutes. **Positive is early, negative is late.** The PDFs
  don't give a unit, but the values make it clear (30, from -19 to 4).
- There is no direction, only the headsign.

## Errors

**Every error has the status 200.** Look for `errorMessage` first:

| Request                        | Reply                                                    |
| ------------------------------ | -------------------------------------------------------- |
| Wrong, unknown or missing key  | `{"errorMessage": "Invalid or unspecified API key"}`     |
| No stop                        | `{"errorMessage": "Invalid or unspecified stop ID"}`     |
| A stop that isn't a number     | `{"errorMessage": "Unspecified API error"}`              |
| A stop that doesn't exist      | `{"stop": "9999999", "timestamp": "…", "arrivals": []}`  |
| A stop without any buses       | The same                                                 |

- **The message for a wrong key depends on the endpoint.** `/routeJSON/` says
  `Application key was not found`, and `/vehicle/` has the first message as XML.
- A deleted key looks like a wrong one, so the app can't tell which it is.
- The stop is checked before the key. A reply without a complaint about the key
  doesn't mean that the key is good.
- A path that doesn't exist returns a web page, not JSON.

## Traps

- **Every value is a string**, and `"0"` is true in JavaScript.
- Times are in Hawaii's time zone, which isn't mentioned anywhere. `new Date(…)`
  would read them in the phone's.
- `timestamp` has seconds and `stopTime` doesn't. A pattern for times has to
  match the whole text, or it finds `08:53 PM` in `10:08:53 PM`.
- The tables in the PDFs disagree with their own examples. The examples are
  right: the list is called `arrivals`, and the date `date`.

## What we don't know

- What the difference is between `"0"` and `"2"` in `estimated`. It doesn't matter
  to the app.
- Whether `adherence` has a limit.
- Whether searching with `/routeJSON/?headsign=` will work again. It returned an
  error 500 for everything.
