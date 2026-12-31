import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/lib/site";
import { ThemeToggle } from "@/components/theme-toggle";

const TITLE = "Real-time trading system";
const DESCRIPTION =
  "How I built a low-latency trading system in Python and Go: one order sent from two servers, a hot path rewritten in Go, and the failures along the way.";

export const metadata: Metadata = {
  title: `${TITLE} | ${site.name}`,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, siteName: site.name, type: "article", images: "/opengraph-image" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: "/opengraph-image" },
};

const RESULTS = [
  { value: "2,600+", label: "real-money orders filled" },
  { value: "8", label: "separate trading automations" },
  { value: "4,000+", label: "markets tracked in real time" },
  { value: "24 of 29", label: "measured races where it traded first" },
  { value: "65 ms", label: "to place an order, down from 948 ms" },
  { value: "99.8%", label: "uptime over a five-week measurement" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-14">
      <h2 className="mb-4 text-xl font-semibold">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-md border bg-surface px-4 py-3">
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-muted">{children}</p>
    </div>
  );
}

function Arrow({ label }: { label: string }) {
  return (
    <p className="py-2 text-center text-sm text-muted">
      <span aria-hidden>↓ </span>
      {label}
    </p>
  );
}

export default function TradingSystem() {
  return (
    <main className="mx-auto max-w-[660px] px-5 pb-24 pt-8 text-[17px] leading-[1.65]">
      <div className="sticky top-0 z-10 -mx-5 flex items-center justify-between gap-4 bg-background px-5 py-3">
        <Link href="/" className="py-1 text-muted hover:text-foreground">
          <span aria-hidden>← </span>Back to home
        </Link>
        <ThemeToggle />
      </div>

      <h1 className="mt-10 text-3xl font-semibold tracking-[-0.01em]">{TITLE}</h1>
      <p className="mt-1 text-muted">Python, Go and AWS. Built and run by me since August 2025.</p>

      <p className="mt-8">
        This is a profitable real-time trading system. It watches live public sources, works out what a change means, and places orders on Kalshi, a regulated
        prediction market exchange. Other bots watch the same sources, so arriving a few hundredths of a second later
        often means getting nothing. It trades my own money, so a duplicate order or a bad restart costs me directly.
      </p>
      <p className="mt-4 text-muted">This page covers the engineering. The markets and strategy are left out on purpose.</p>

      <dl className="mt-10 grid grid-cols-1 gap-x-8 gap-y-5 border-y py-6 sm:grid-cols-2">
        {RESULTS.map((r) => (
          <div key={r.label} className="flex flex-col-reverse">
            <dt className="text-sm text-muted">{r.label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{r.value}</dd>
          </div>
        ))}
      </dl>

      <Section title="How it fits together">
        <figure>
          <Box title="Live sources">Polled at about 68 requests a second across several sites</Box>
          <Arrow label="a change appears" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Box title="Server near the source">
              Go reads the change and fires. Python sizes orders ahead of time and keeps the books.
            </Box>
            <Box title="Server near the exchange">
              Gets a signed message from the first server and sends the same orders, about 2 ms from the exchange.
            </Box>
          </div>
          <Arrow label="both send the same order IDs" />
          <Box title="Exchange">Accepts the first copy of each order and refuses the second</Box>
          <figcaption className="mt-3 text-sm text-muted">
            Moving execution beside the exchange cut the one-way trip from about 27 ms to 2 ms.
          </figcaption>
        </figure>
      </Section>

      <Section title="Sending every order twice, on purpose">
        <p>
          I wanted two servers so that one could fail, or simply be slower that day, without losing the trade. The risk
          is obvious: two servers can also buy twice.
        </p>
        <p>
          Instead of having them agree on who goes first, which costs a network round trip, both derive the same order ID
          from the same event. The exchange refuses an ID it has already seen, so whichever copy arrives first runs and
          the other gets a conflict back. I tested that against the live exchange before relying on it.
        </p>
        <p>
          It has a limit. The exchange only remembers an ID for so long, so this protects against two copies racing, not
          against a server that restarts much later with old state. That case needs its own checks on startup.
        </p>
      </Section>

      <Section title="Doing the work before it's needed">
        <p>
          Most of the delay wasn&apos;t in deciding. It was in opening connections, signing requests and handing work
          between threads. So the system does those ahead of time:
        </p>
        <ul className="list-disc space-y-1 pl-5 marker:text-muted">
          <li>
            <strong className="font-semibold">Warm connections.</strong>{" "}The first call of a process took about 948 ms
            and a warm one about 65 ms, so a pool of open connections is pinged to keep it ready.
          </li>
          <li>
            <strong className="font-semibold">Decisions made early.</strong>{" "}A background thread works out the orders for
            every value the source could plausibly change to. If anything they depend on has moved, they&apos;re thrown
            away and worked out fresh.
          </li>
          <li>
            <strong className="font-semibold">Signatures made early.</strong>{" "}Each request&apos;s signature covers the
            time, method and path but not the body, so a few signed headers can sit ready for a few seconds.
          </li>
        </ul>
      </Section>

      <Section title="Moving the hot path to Go">
        <p>
          Python was fast enough on a typical change. The problem was the slow ones, where threads waited on each other.
          I moved only the part that reads the source and sends orders to Go. Python kept the sizing, limits and
          bookkeeping, because that logic was already tested and changes more often.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px] tabular-nums">
            <caption className="mb-2 text-left text-sm text-muted">
              Source change to first order received. Offline benchmark against fake servers, 60 changes each.
            </caption>
            <thead>
              <tr className="border-b text-sm text-muted">
                <th scope="col" className="py-2 pr-4 font-normal"></th>
                <th scope="col" className="py-2 pr-4 font-normal">Python</th>
                <th scope="col" className="py-2 font-normal">Go</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b">
                <th scope="row" className="py-2 pr-4 font-normal">Median</th>
                <td className="py-2 pr-4">1.09 ms</td>
                <td className="py-2">0.44 ms</td>
              </tr>
              <tr className="border-b">
                <th scope="row" className="py-2 pr-4 font-normal">Slowest</th>
                <td className="py-2 pr-4">26.0 ms</td>
                <td className="py-2">1.15 ms</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          To trust the rewrite, tests compare Go&apos;s order IDs and request bodies with Python&apos;s, byte for byte.
          The first Go build also couldn&apos;t trade at all: it refused any connection that left the machine. Live
          access came later, as a separate, deliberate step. If Go becomes unhealthy, Python takes the reads back.
        </p>
      </Section>

      <Section title="What went wrong">
        <p>
          <strong className="font-semibold">The exchange started dropping quiet connections.</strong>{" "}One day in November
          its load balancer began closing any new connection that sent nothing for about 10 seconds, often several at
          once. My pool looked full, but orders were landing on cold connections. Now every new connection sends a ping
          immediately, and one failed ping triggers a check of the whole idle pool.
        </p>
        <p>
          <strong className="font-semibold">Restarting automatically was the wrong default.</strong>{" "}The service was set
          to restart whenever it stopped. In review I realized that included the times it had stopped itself for safety,
          and a restart would have reset the order limit and carried on. Now a crash restarts it, but a deliberate halt
          stays down until I start it again, even after a reboot.
        </p>
      </Section>

      <Section title="Listening to live audio">
        <p>
          A separate pipeline does the same for speech. The first version ran Whisper locally. Later ones stream audio
          over WebSockets to a transcription service and match keywords as the words arrive, taking about 1.5 seconds
          from audio to order.
        </p>
      </Section>

      <Section title="Why the code is private">
        <p>
          It trades a real-money account, so the repositories stay closed. For code you can read, see{" "}
          <a className="text-link" href="https://github.com/rishikk99/hevy-mcp">
            hevy-mcp
          </a>
          .
        </p>
      </Section>

      <footer className="mt-20 flex flex-wrap gap-x-2 border-t pt-4 text-sm text-muted">
        <Link className="text-link" href="/">
          Back to home
        </Link>
        <span>/</span>
        <a className="text-link" href={`mailto:${site.email}`}>
          {site.email}
        </a>
      </footer>
    </main>
  );
}
