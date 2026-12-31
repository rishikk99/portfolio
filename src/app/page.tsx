import Link from "next/link";
import { site } from "@/lib/site";
import { LastWorkout } from "@/components/last-workout";
import { ThemeToggle } from "@/components/theme-toggle";
import { SideNav } from "@/components/side-nav";
import { LogoMark } from "@/components/logo-mark";
import { ContactForm } from "@/components/contact-form";
import { Snow } from "@/components/snow";

const SECTIONS = [
  { id: "about", label: "About" },
  { id: "work", label: "Selected work" },
  { id: "experience", label: "Experience" },
  { id: "education", label: "Education" },
  { id: "contact", label: "Contact" },
];

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-16 scroll-mt-8">
      <h2 className="mb-6 border-b pb-2 text-sm font-semibold text-heading">{title}</h2>
      {children}
    </section>
  );
}

/** An intro paragraph, with site.aboutLink's text linked if it's in this one. */
function Intro({ text }: { text: string }) {
  const [before, after] = text.split(site.aboutLink.text);
  if (after === undefined) return <p>{text}</p>;
  return (
    <p>
      {before}
      <a className="text-link" href={site.aboutLink.href}>{site.aboutLink.text}</a>
      {after}
    </p>
  );
}

export default function Home() {
  return (
    <div className="mx-auto max-w-[920px] px-5 lg:grid lg:grid-cols-[11rem_1fr] lg:gap-14">
      <Snow />
      <aside className="hidden pt-20 lg:block">
        <SideNav items={SECTIONS} />
      </aside>

      <main className="max-w-[660px] pb-24 pt-20 text-[17px] leading-[1.65]">
        <div id="about" className="scroll-mt-8">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <LogoMark size={56} />
              <div>
                <h1 className="text-2xl font-semibold min-[375px]:text-3xl tracking-[-0.01em]">{site.name}</h1>
                <p className="mt-1 text-muted">{site.role}</p>
              </div>
            </div>
            <ThemeToggle />
          </div>

          <div className="mt-8 space-y-4">
            {site.about.map((p, i) => (
              <Intro key={i} text={p} />
            ))}
          </div>

          <p className="mt-6 flex flex-wrap gap-x-2 text-muted">
            <a className="text-link text-foreground" href={`mailto:${site.email}`}>{site.email}</a>
            <span>/</span>
            <a className="text-link" href={site.socials.github}>GitHub</a>
            <span>/</span>
            <a className="text-link" href={site.socials.linkedin}>LinkedIn</a>
            {site.resumeUrl && (
              <>
                <span>/</span>
                <a className="text-link" href={site.resumeUrl}>Résumé</a>
              </>
            )}
          </p>
        </div>

        <Section id="work" title="Selected work">
          <div className="space-y-12">
            {site.work.map((w) => (
              <article key={w.name}>
                <h3 className="text-xl font-semibold">
                  {w.href ? (
                    <Link className="text-link" href={w.href}>{w.name}</Link>
                  ) : (
                    w.name
                  )}
                </h3>
                <p className="text-muted">{w.oneLiner}</p>
                <p className="mt-3">{w.description}</p>
                <ul className="mt-3 list-disc space-y-1 pl-5 marker:text-muted">
                  {w.details.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
                {w.live && <LastWorkout />}
                {w.more && (
                  <p className="mt-3">
                    <Link className="text-link" href={w.more.href}>{w.more.label}</Link>
                  </p>
                )}
                <p className="mt-3 text-sm text-muted">{w.tech.join(" · ")}</p>
              </article>
            ))}
          </div>
        </Section>

        <Section id="experience" title="Experience">
          <div className="space-y-9">
            {site.experience.map((job) => (
              <article key={job.company}>
                <h3 className="font-semibold">{job.company}</h3>
                <ol className={job.roles.length > 1 ? "mt-2 space-y-4 border-l pl-4" : "mt-1"}>
                  {job.roles.map((r) => (
                    <li key={r.title}>
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                        <span className="text-muted">{r.title}</span>
                        <span className="text-sm tabular-nums text-muted">{r.period}</span>
                      </div>
                      {r.summary && <p className="mt-1">{r.summary}</p>}
                    </li>
                  ))}
                </ol>
              </article>
            ))}
          </div>
        </Section>

        <Section id="education" title="Education">
          <p className="font-semibold">{site.education.school}</p>
          <ol className="mt-2 space-y-4 border-l pl-4">
            {site.education.degrees.map((d) => (
              <li key={d.name}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span>{d.name}</span>
                  <span className="text-sm tabular-nums text-muted">{d.date}</span>
                </div>
                {d.details.map((line) => (
                  <p key={line} className="text-muted">{line}</p>
                ))}
              </li>
            ))}
          </ol>
        </Section>

        <Section id="contact" title="Contact">
          <p className="mb-5">
            Send me a note here, or email{" "}
            <a className="text-link" href={`mailto:${site.email}`}>
              {site.email}
            </a>
            .
          </p>
          <ContactForm />
        </Section>

        <footer className="mt-20 border-t pt-4 text-sm text-muted">
          © {Math.max(2027, new Date().getFullYear())} {site.name}
        </footer>
      </main>
    </div>
  );
}
