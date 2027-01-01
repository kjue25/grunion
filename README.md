# grunion
Grunion run website by Kylie and Jenny

## Run it

```bash
npm install
npm run dev
```

`npm run build` writes the static site to `dist/`, ready for any static host. `npm test` checks the predictions against the state's 2025 and 2026 schedules.

## Where things are

- `src/App.tsx`: the questions, the words on the left and the scene on the right for each one
- `src/components/Placeholder.tsx`: stand-ins for artwork. Put a file in `public/` and pass `src="./file.png"` to swap one in
- `src/components/Beach.tsx`: the sea, sand and fish
- `src/lib/grunion.ts`: how runs are predicted
  Scenes are split by default (words left, picture right). Give one `layout: "full"` and leave out `text` to use the whole screen
- `src/LocalTides.tsx`: the `/tides` page, with tides for the NOAA station nearest the visitor
- `src/lib/places.ts`: the beach areas and their NOAA tide stations
- `src/lib/saved-tides/`: a saved copy of NOAA's tides, used only when NOAA is down. Run `npm run save-tides` every January to refresh it

## Preview another night

Add `?now=` and a California time to the address, for example `?now=2027-04-07T21:30`.
