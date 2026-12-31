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
  { value: "70+ GB", label: "of order book data collected a month" },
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
        often means getting nothing. It trades my own money.
      </p>

      <dl className="mt-10 grid grid-cols-2 gap-x-5 gap-y-5 border-y py-6 sm:gap-x-8">
        {RESULTS.map((r) => (
          <div key={r.label} className="flex flex-col-reverse justify-end">
            <dt className="text-sm text-muted">{r.label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{r.value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-10">
        The system is made up of separate automations, each watching something different. The rest of this page is a case
        study of one of them, from spotting a change to placing the order. In 29 measured races against other bots from Aug - Oct 2026, it
        traded first in 24. The markets and strategy are left out on purpose.
      </p>

      <Section title="How it fits together">
        <figure>
          <Box title="Live source">Checked many times a second by two servers, each on its own</Box>
          <Arrow label="a change appears" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Box title="Reader near the source">Sees the change sooner, but its order has farther to travel.</Box>
            <Box title="Reader near the exchange">Sees the change later, but its order gets there almost immediately.</Box>
          </div>
          <Arrow label="both send the same order" />
          <Box title="Exchange">Accepts whichever copy arrives first and refuses the other</Box>
          <figcaption className="mt-3 text-sm text-muted">
            The two routes take almost the same total time, so small network delays decide which one wins.
          </figcaption>
        </figure>
      </Section>

      <Section title="Sending every order twice, on purpose">
        <p>
          Network speed isn&apos;t steady. The same trip can take a little longer from one moment to the next, which is
          called jitter, and in a race this close that can lose the trade. With two readers, a slow moment on one
          doesn&apos;t matter if the other is on time. It also means one can fail without stopping the system.
        </p>
        <p>
          The risk is obvious: two servers can also buy twice. Having them agree on who goes first would cost a network
          round trip, so instead both work out the same order ID from the same change. The exchange refuses an ID it has
          already seen, so the first copy runs and the other is turned away. I tested that against the live exchange
          before relying on it.
        </p>
        <p>
          It has a limit. The exchange only remembers an ID for so long. When I tested it, a reused ID was still refused 10
          minutes later and accepted 60 minutes later. So this protects against two copies racing, not against a server that
          restarts much later with old state. That case needs its own checks on startup.
        </p>
      </Section>

      <Section title="Doing the work before it's needed">
        <p>
          Most of the delay wasn&apos;t in deciding. It was in opening connections, signing requests and handing work
          between threads. So the system does those ahead of time:
        </p>
        <ul className="list-disc space-y-1 pl-5 marker:text-muted">
          <li>
            <strong className="font-semibold">Connections opened early.</strong>{" "}A new connection to the exchange costs
            about 150 ms, so 16 stay open and are pinged in turn to keep them ready.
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
          <li>
            <strong className="font-semibold">Replacements lined up early.</strong>{" "}Servers close a connection after a set
            number of requests. The system counts them and has a new connection ready before the old one runs out.
          </li>
          <li>
            <strong className="font-semibold">Send first, log after.</strong>{" "}Writing the record before the order was
            costing 15 to 20 ms, so the order now goes out first.
          </li>
        </ul>
        <p>
          In an offline test, deciding early and sending on an open connection cut the time from reading a change to
          sending the first order from 2.86 ms to 0.56 ms.
        </p>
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
          If Go becomes unhealthy, Python takes the reads back.
        </p>
      </Section>

      <Section title="Risk controls">
        <p>
          Speed only matters if the bot is right, and sometimes it isn&apos;t. So the less certain a signal is, the less the
          bot can spend on it.
        </p>
        <ul className="list-disc space-y-2 pl-5 marker:text-muted">
          <li>
            <strong className="font-semibold">Price and size scale with certainty.</strong>{" "}
            The earliest signal can buy only a small amount, at prices that leave room for being wrong. Full
            size comes only after a second source confirms the change, and even then each order is capped.
          </li>
          <li>
            <strong className="font-semibold">I chose a cap over more profit.</strong>{" "}
            Larger orders would have made more, but the worst false trigger would have cost far more than
            the extra profit.
          </li>
          <li>
            <strong className="font-semibold">It stops when the rules change.</strong>{" "}
            Before trading new markets, the bot compares their rules with the previous ones, allowing only
            dates and thresholds to change. Any other difference stops trading and shows the change. The exchange has
            reworded the rules more than once. Each time, the bot stopped and waited for me.
          </li>
          <li>
            <strong className="font-semibold">Restarting needs a person.</strong>{" "}
            Trading is switched on by a file that the bot deletes when it stops itself, so a crash or
            restart can&apos;t quietly resume trading.
          </li>
          <li>
            <strong className="font-semibold">Undercounting is safe; overcounting isn&apos;t.</strong>{" "}
            If a counted item disappears from the source, the bot lowers its count and cancels bids that
            relied on it. A brief glitch once cancelled a resting order this way. The fills it missed were
            small, a price I&apos;d pay again.
          </li>
          <li>
            <strong className="font-semibold">It only counts its own trades.</strong>{" "}
            The bot recognizes its own orders by their IDs and ignores everything else on the account. An
            earlier version read the whole account&apos;s position, which could make it skip a buy or buy
            again.
          </li>
          <li>
            <strong className="font-semibold">One copy at a time, and signed signals.</strong>{" "}
            On each server, a lock stops a second copy from starting. Messages from the reader to the trader are signed, so a forged one
            can&apos;t trigger a trade.
          </li>
        </ul>
      </Section>

      <Section title="What went wrong">
        <p>
          <strong className="font-semibold">The exchange started dropping quiet connections.</strong>{" "}One day in November
          its load balancer began closing any new connection that sent nothing for about 10 seconds, often several at
          once. My pool looked full, but orders were landing on cold connections. Now every new connection sends a ping
          immediately, and one failed ping triggers a check of the whole idle pool.
        </p>
        <p>
          <strong className="font-semibold">One in five test orders was about 100 ms late.</strong>{" "}Nothing in my code
          explained it, so I captured the network traffic. My requests were leaving on time. The delay was past my server, at
          the content delivery network in front of the exchange, which sometimes had to open a new connection of its own.
          Keeping my side warm couldn&apos;t fix that. I switched to an address that reaches the exchange directly, and the
          slow orders went away.
        </p>
        <p>
          <strong className="font-semibold">Some connections were slow for life.</strong>{" "}From one location, identical
          connections to the source took either 34 ms or 89 ms per read, and each one stayed that way until it closed. They
          were being sent down different network routes. Now each connection is timed as it opens, and a slow one is
          replaced right away.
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
