/**
 * Single source of truth for all your content.
 * Edit the values here and the whole site updates — no need to touch components.
 */
export const site = {
  name: "Rishik Kanchanapally",
  role: "Backend engineer for AI products",
  // Used for search results and link previews.
  tagline: "LLM document services and low-latency, real-time systems.",
  intro:
    "Backend engineer for AI products. I own LLM services end to end at Blue Cross Blue Shield and run a profitable real-time trading system of my own in Python and Go.",
  email: "rishik.kanchanapally@gmail.com",
  // Built from scripts/resume.html with `npm run build:resume`.
  resumeUrl: "/resume.pdf" as string,
  // Set this to the deployed domain (e.g. "https://rishikk.com") so social
  // shares get absolute URLs; empty is fine during local dev.
  url: "https://rishikk.com" as string,

  socials: {
    linkedin: "https://www.linkedin.com/in/rishikk",
    github: "https://github.com/rishikk99",
  },

  about: [
    "I'm an AI developer at Blue Cross Blue Shield, where I led the move of our team's internal apps to Postgres. I also design, build and own multiple LLM systems that turn medical faxes into structured data, processing thousands each month.",
    "On my own, I run a profitable real-time trading system in Python and Go that has filled more than 2,600 real-money orders.",
    "I build most of my side projects to make my life easier. I lift, so I built a way to talk to my workout app in plain English. I follow an online community that posts thousands of messages a day, so I built a multi-agent workflow that turns it all into a knowledge base I can ask questions to. I also made a daily quiz game about what America was paying attention to that day.",
  ],
  // The first match of `text` in the intro becomes a link.
  aboutLink: { text: "daily quiz game", href: "https://daily.rishikk.com" },

  education: {
    school: "The University of Texas at Dallas",
    degrees: [
      {
        name: "M.S. Computer Science",
        date: "May 2026",
        details: [
          "Concentration in Intelligent Systems",
          "Relevant coursework: Machine Learning, Artificial Intelligence, Natural Language Processing, Virtual Reality, Quantum Computing",
        ],
      },
      {
        name: "B.S. Computer Science",
        date: "May 2025",
        details: ["National Merit Scholar", "CS² Honors, a program with about 35 graduates a year"],
      },
    ],
  },

  // Shown in order. `href` links the title, `more` adds a link under the text,
  // and `live` shows the last-workout card (src/components/last-workout.tsx).
  work: [
    {
      name: "Document extraction with LLMs",
      oneLiner: "Arkansas Blue Cross and Blue Shield",
      description:
        "Two services that read faxes so people don't have to. One is in production: it separates urgent faxes from non-urgent ones so they get routed differently, and lists the requested medications on urgent pharmacy faxes. The other is an API that pulls 66 fields from prior authorization forms, and I've demoed it live to leadership.",
      details: [
        "97% of urgent faxes reach the pharmacy team with requested medications already listed",
        "Cut the cost per page by about 90% by switching models, after checking results by hand on dozens of forms",
        "Processes thousands of faxes each month",
      ],
      tech: ["Python", "Flask", "Databricks", "PostgreSQL", "Vision LLMs"],
      href: "",
      more: { label: "See a mockup of the fax routing", href: "/work/fax-routing" },
      live: false,
    },
    {
      name: "Real-time trading system",
      oneLiner: "Python and Go on AWS, trading on Kalshi with real money",
      description:
        "A profitable system that watches live sources, decides, and places orders in milliseconds. Two servers send the same order, and the exchange only accepts one of them.",
      details: [
        "First to trade in 24 of 29 measured races against other bots",
        "Order latency cut from 948 ms on a cold connection to 65 ms by keeping connections warm",
        "99.8% uptime over a five-week measurement",
      ],
      tech: ["Python", "Go", "AWS", "WebSockets", "systemd"],
      href: "/work/trading-system",
      more: { label: "Read the case study", href: "/work/trading-system" },
      live: false,
    },
    {
      name: "hevy-mcp",
      oneLiner: "Plain English for my favorite workout app, open source",
      description:
        "Connects the Hevy workout app to Claude. I describe the routine I want and it appears in the app, or I ask how my lifts, volume and PRs have changed over time.",
      details: [
        "Runs on Cloudflare Workers for $0 a month, with an hourly sync into SQLite",
        "Its own OAuth 2.1 sign-in, so only I can use it",
        "Numbers match Hevy's own to the gram; 351 tests",
      ],
      tech: ["TypeScript", "Python", "Cloudflare Workers", "SQLite", "OAuth"],
      href: "https://github.com/rishikk99/hevy-mcp",
      more: { label: "Code on GitHub", href: "https://github.com/rishikk99/hevy-mcp" },
      live: true,
    },
  ],

  // Feeds the "live from the connector" card.
  lastWorkoutUrl: "https://hevy.rishikk.com/public/last-workout",

  // One entry per company; roles newest first.
  experience: [
    {
      company: "Arkansas Blue Cross & Blue Shield",
      roles: [
        {
          title: "AI Developer",
          period: "Jul 2026 – present",
          summary: "Beyond the document services above, I led the move of our team's internal apps from Delta tables to Postgres, which cut cold loads on an internal AI assistant from up to 10 seconds to about 2. I built an admin screen that lets analysts change what gets extracted and switch models without touching code. I also build agents in Microsoft Foundry and Copilot Studio, and migrated a Java application from WebSphere to Spring Boot.",
        },
        {
          title: "Developer Associate",
          period: "Aug 2024 – Dec 2024",
          summary: "Trained an NLP and OCR model to read handwritten fields on prior authorization forms, so less had to be typed in by hand.",
        },
        {
          title: "Software Engineering Intern",
          period: "May 2024 – Aug 2024",
          summary: "Built a Java automation system for Medicare claims pricing, projected to save ~10,000 manual hours a year. It's still in production.",
        },
      ],
    },
    {
      company: "Paycom",
      roles: [
        {
          title: "Software Development Engineer Intern",
          period: "May 2025 – Aug 2025",
          summary: "Built C# tooling that ran payroll workflows end to end through internal REST APIs, packaged in Docker, and a shared utility library other teams used. Also caught a schema mismatch in a database migration before it was released.",
        },
      ],
    },
    {
      company: "Apothewell",
      roles: [
        {
          title: "Full-Stack Engineer Intern",
          period: "May 2021 – Apr 2022",
          summary: "Built and deployed a Flask web app on Linux with dynamic forms and email-based workflows.",
        },
      ],
    },
  ],
} as const;

export type Site = typeof site;
