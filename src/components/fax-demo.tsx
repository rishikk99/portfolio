"use client";

import { useEffect, useRef, useState } from "react";
import type { Worker } from "tesseract.js";
import { FAXES, route } from "@/lib/sample-fax";

type Status = "idle" | "loading" | "reading" | "error";

const PAGE = { width: 760, height: 640 };

function draw(canvas: HTMLCanvasElement, lines: readonly string[]) {
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, PAGE.width, PAGE.height);
  ctx.fillStyle = "#1a1a1a";
  ctx.font = '30px "Courier New", Courier, monospace';
  lines.forEach((line, i) => ctx.fillText(line, 60, 80 + i * 44));
}

/** Reads a made-up fax with Tesseract in the visitor's own browser and shows where it would go. */
export function FaxDemo() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reader = useRef<Promise<Worker> | null>(null);
  const [picked, setPicked] = useState(0);
  const [status, setStatus] = useState<Status>("idle");
  const [result, setResult] = useState<ReturnType<typeof route> | null>(null);
  const fax = FAXES[picked];
  const busy = status === "loading" || status === "reading";

  useEffect(() => {
    if (canvas.current) draw(canvas.current, FAXES[picked].lines);
  }, [picked]);

  useEffect(() => () => void reader.current?.then((w) => w.terminate(), () => {}), []);

  // Loaded on the first read, not with the page: it's several megabytes.
  function getReader() {
    reader.current ??= import("tesseract.js").then(async ({ default: tesseract }) => {
      const worker = await tesseract.createWorker("eng", tesseract.OEM.LSTM_ONLY, {
        workerPath: "/ocr/worker.min.js",
        corePath: "/ocr",
        langPath: "/ocr",
        workerBlobURL: false,
      });
      await worker.setParameters({ tessedit_pageseg_mode: tesseract.PSM.SINGLE_BLOCK });
      return worker;
    });
    return reader.current;
  }

  async function read() {
    setResult(null);
    setStatus("loading");
    try {
      const worker = await getReader();
      setStatus("reading");
      const { data } = await worker.recognize(canvas.current!);
      setResult(route(data.text));
      setStatus("idle");
    } catch {
      reader.current = null;
      setStatus("error");
    }
  }

  return (
    <div className="space-y-5">
      <fieldset disabled={busy} className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <legend className="mb-1 text-sm text-muted">Pick a made-up fax</legend>
        {FAXES.map((f, i) => (
          <label key={f.label} className="flex items-center gap-2">
            <input
              type="radio"
              name="fax"
              className="accent-accent"
              checked={picked === i}
              onChange={() => {
                setPicked(i);
                setResult(null);
                setStatus("idle");
              }}
            />
            {f.label}
          </label>
        ))}
      </fieldset>

      <canvas
        ref={canvas}
        width={PAGE.width}
        height={PAGE.height}
        role="img"
        aria-label={`Made-up fax. ${fax.lines.filter(Boolean).join(". ")}`}
        className="block h-auto w-full rounded-sm border bg-white"
      />

      <button
        type="button"
        onClick={read}
        disabled={busy}
        className="rounded-md border bg-foreground px-4 py-2 text-[15px] text-background disabled:opacity-50"
      >
        {status === "loading" ? "Loading the reader…" : status === "reading" ? "Reading…" : "Read this fax"}
      </button>

      <div aria-live="polite">
        {status === "error" && <p>The reader didn&apos;t load. Check your connection and try again.</p>}
        {result && (
          <>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded-md border bg-surface px-4 py-3">
              <dt className="text-muted">Urgent</dt>
              <dd className="font-semibold">{result.urgent ? "Yes" : "No"}</dd>
              <dt className="text-muted">Goes to</dt>
              <dd className="font-semibold">{result.urgent ? "Urgent queue" : "Standard queue"}</dd>
              {result.medications.length > 0 && (
                <>
                  <dt className="text-muted">Medications</dt>
                  <dd>
                    <ul>
                      {result.medications.map((m) => (
                        <li key={m}>{m}</li>
                      ))}
                    </ul>
                  </dd>
                </>
              )}
            </dl>
            <details className="mt-3 text-sm text-muted">
              <summary className="cursor-pointer">See the text it read</summary>
              <p className="mt-2 whitespace-pre-line">{result.lines.join("\n")}</p>
            </details>
          </>
        )}
      </div>
    </div>
  );
}
