# The terms of the data

The arrivals and routes belong to Oahu Transit Services. These are the parts of
its terms that matter for the app. The full text is in
[Web_Services_API.pdf](api/Web_Services_API.pdf). To read it as text, run
`node scripts/pdf-text.mjs docs/api/Web_Services_API.pdf`.

## The attribution

Wherever the app shows the data, it has to show this, word for word. There is no
full stop after "Inc":

```
Route and arrival data provided by permission of Oahu Transit Services, Inc
```

The text is in [`lib/legal.ts`](../lib/legal.ts), and
[`Attribution`](../components/Attribution.tsx) displays it. It has to be
"prominently displayed", but the terms don't say where. In the app, it is always
visible below the content that it is about:

- Every screen with stops, routes or arrivals has it, below the list.
- The sheet on the map leaves it out at its smallest height, where only one row
  is visible.
- The screen that asks for the key doesn't have it, because it shows no data.

## Names

`OTS` and `HEA` are trademarks. An app that uses them has to add an asterisk and
a sentence about it. This one doesn't use them in anything a rider reads, nor
`TheBus`.

## Other terms

- The data may be used, copied and passed on. Nothing limits it to personal use.
- The permission **can be taken back** at any time.
- The data comes "as is", without any warranty.
- Whoever uses it has to protect Oahu Transit Services from claims by others.

## Our own rules

- **The number of the driver must never be displayed, logged or saved.** The API
  sends it with every bus. It identifies a person. `parseVehicles.ts` never
  reads it.
- "This is an unofficial app" in the settings isn't required. It is there
  because it is true.
- Everybody uses their own API key. It is in the keychain of the phone, and never
  in the app itself, where others could find it.
