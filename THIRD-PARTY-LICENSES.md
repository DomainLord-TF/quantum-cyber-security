# Third-party licences

## Installed via npm (not bundled in this repository)

Installed dependencies are fetched by `bun install` and are not part of this
repository; their licence texts ship inside each package.

| Package | Version | Licence |
|---|---|---|
| react | 19.2.5 | MIT |
| react-dom | 19.2.5 | MIT |
| recharts | 2.15.3 | MIT |
| lucide-react | 0.469.0 | ISC |
| tailwindcss (dev) | 4.1.13 | MIT |
| tailwindcss-safe-area (dev) | 1.3.0 | MIT |
| bun-plugin-tailwind (dev) | 0.0.15 | MIT |
| @types/react (dev) | 19.2.14 | MIT |
| @types/react-dom (dev) | 19.2.3 | MIT |
| typescript (dev) | 5.6.3 | Apache-2.0 |
| playwright-core (dev, browser checks) | 1.66.1 | Apache-2.0 |

## Fonts

The interface loads IBM Plex Sans and IBM Plex Mono from Google Fonts at
runtime (see the `@import` at the top of `client/src/theme.css`). Both are
licensed under the SIL Open Font License 1.1. If the fonts cannot load, the
page falls back to system fonts and everything still works.

## Artwork

Every illustration is inline SVG line art written in `client/src/App.tsx`,
plus icons from lucide-react. There are no image files; the SVG is covered by
this repository's MIT licence.
