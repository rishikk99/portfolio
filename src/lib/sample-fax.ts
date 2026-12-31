// Made-up faxes, and a simple rule written only for this page.

export const FAXES = [
  {
    label: "Fax 1",
    lines: [
      "Maple Example Clinic",
      "",
      "URGENT MEDICATION REQUEST",
      "",
      "Patient: Sam Sample",
      "Doctor: Pat Placeholder",
      "",
      "Medications:",
      "Examplin 10 mg tablets",
      "Placeborol 5 mg capsules",
      "",
      "Please review this today.",
    ],
  },
  {
    label: "Fax 2",
    lines: [
      "Fictional Health Center",
      "",
      "MEDICATION REQUEST",
      "",
      "Patient: Alex Testcase",
      "Doctor: Robin Madeup",
      "",
      "Medications:",
      "Samplezine 20 mg tablets",
      "",
      "Refill for next month.",
      "There is no rush.",
    ],
  },
  {
    label: "Fax 3",
    lines: [
      "Pretend Family Practice",
      "",
      "RECORDS REQUEST",
      "",
      "Patient: Jamie Notreal",
      "Sent by: Front desk",
      "",
      "Please send a copy of the last",
      "visit summary when you can.",
    ],
  },
] as const;

/** Decides whether a fax is urgent, using only the text the OCR software read. */
export function route(text: string) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const urgent = /\burgent\b/i.test(text);
  const list = lines.findIndex((l) => /^medications\W*$/i.test(l));
  const medications = urgent && list >= 0 ? lines.slice(list + 1).filter((l) => /\d+ ?mg\b/i.test(l)) : [];
  return { urgent, medications, lines };
}
