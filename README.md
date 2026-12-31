# Rishik Kanchanapally

Personal site. Next.js 16 (App Router), React 19, TypeScript, Tailwind v4.

A plain, one-column page: a short intro, selected work, experience, education. A few things worth knowing:

- **Live workout card.** The hevy-mcp entry shows my most recent workout, fetched in the browser from
  [hevy-mcp](https://github.com/rishikk99/hevy-mcp)'s one public endpoint
  (`/public/last-workout`). It only ever returns a generic label, days ago, sets and minutes. If the
  endpoint can't be reached, the card doesn't render.
- **Case studies** live under `/work`. The first covers my
  [trading system](src/app/work/trading-system/page.tsx): engineering only, no strategy or returns.
- **Fax routing mockup** at [`/work/fax-routing`](src/app/work/fax-routing/page.tsx): made-up faxes read in the browser
  with Tesseract. It contains no code, forms or data from my job. `npm run ocr` copies Tesseract's files into `public/ocr`.
- **Light and dark mode:** follows the device setting; the sun/moon button overrides it and is remembered.
- **Section list:** on wide screens, a list of sections on the left marks the one you're reading.
- **404 page:** a small canvas runner game, also at `/play`.
- **Generated assets:** the favicon, touch icon and Open Graph card are rendered from code at build
  time (`src/app/icon.tsx`, `opengraph-image.tsx`).

All content lives in [`src/lib/site.ts`](src/lib/site.ts). Design notes are in
[`ART_DIRECTION.md`](ART_DIRECTION.md). `npm run build:resume` renders `scripts/resume.html` to
`public/resume.pdf` with headless Chrome.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm run lint
npm run build
```

## Contact form limits

More than 3 messages in any 5 minutes closes the form for everybody. The first two times in 24 hours it reopens after 5 minutes; the third time it stays closed until you run `npm run form:reopen`. You get an email each time it closes. The numbers are at the top of `worker/index.ts`.

Every attempt is saved in the `attempts` table with its connection details, and refused messages are kept there too (up to 1,000 attempts a day). Run `npm run db:migrate` before deploying a change to `migrations/`.
