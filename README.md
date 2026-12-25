# Élaan Media website

Version 10 (2026-12-25), official logo, own typeface, new opening, half-automatic scrolling. A static site: no database, no build step needed to host it.

- The site is in the root folder: `index.html`, `app.js`, `cards/`, `fonts/`, `img/`.
- Look at it locally: `python -m http.server 5210`, then open http://localhost:5210/ (double-clicking `index.html` doesn't work).
- The editable source is in `source/`.

## Before launch

1. Booking link and email: `data-booking` and `data-email` on the `<html>` tag. Until then the buttons say they aren't connected.
2. Remove `<meta name="robots" content="noindex">` and `robots.txt`.
3. On a new domain: change the address in `og:image`.

## Changing it

Copy `cards/`, `fonts/` and `img/` into `source/dist/`, edit the files in `source/src/`, run `bun build.ts <number>` in `source/`, then copy `app.js` and `index.html` back to the root folder. Needs bun, and Python with fontTools and brotli.

New cards or photos: in `source/cards-src/` run `python tone.py`, `bun render.ts <temp folder>`, `python cards.py <temp folder>`, `python colour.py` (needs playwright, and Python with OpenCV).

## Photos

The beauty photos are free stock (CC0) found through Openverse; the people in them are models, not clients. Sources: `source/cards-src/photos/SOURCES.md`.
