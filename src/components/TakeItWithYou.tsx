"use client";

import QRCode from "qrcode";
import Icon from "@/components/Icons";
import { useEffect, useMemo, useState } from "react";
import { countdown, countdownLabel, encodeShare, whatsappChecklist } from "@/lib/share";
import type { FinalResult } from "@/lib/types";

/** After planning: countdown, a share link + QR code for the day-of plan, and a WhatsApp-ready checklist. */
export default function TakeItWithYou({ result }: { result: FinalResult }) {
  const c = useMemo(() => countdown(result.input.date, result.plan.checklist), [result]);
  const wa = useMemo(() => whatsappChecklist(result), [result]);
  const [link, setLink] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState<"link" | "wa" | null>(null);
  const [bigQr, setBigQr] = useState(false);

  useEffect(() => {
    let alive = true;
    void encodeShare(result).then(async (code) => {
      const url = `${window.location.origin}/plan#p=${code}`;
      const dark = document.documentElement.dataset.theme === "dark";
      const svg = await QRCode.toString(url, {
        type: "svg",
        errorCorrectionLevel: "L",
        margin: 1,
        color: { dark: dark ? "#eeece6" : "#16140f", light: "#00000000" },
      });
      if (!alive) return;
      setLink(url);
      setQr(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`);
    });
    return () => {
      alive = false;
    };
  }, [result]);

  const copy = async (text: string, what: "link" | "wa") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      window.setTimeout(() => setCopied((v) => (v === what ? null : v)), 1800);
    } catch {
      /* clipboard blocked: the text is still visible to copy by hand */
    }
  };
  const share = async () => {
    if (!link) return;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: result.input.eventType, text: `${result.input.eventType} — day-of plan`, url: link });
        return;
      } catch {
        /* cancelled: fall back to copying */
      }
    }
    void copy(link, "link");
  };

  const big = c.daysLeft > 0 ? c.daysLeft : c.daysLeft === 0 ? "0" : "—";

  return (
    <section aria-labelledby="take-h" className="card take-kit p-5 sm:p-6">
      {/* Countdown */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="eyebrow">Take it with you</p>
          <h2 id="take-h" className="h2 mt-1">
            Share the plan
          </h2>
          <p className="mt-1 text-[13.5px] text-ink-3">{countdownLabel(c)}</p>
        </div>
        <div className="countdown-badge" aria-hidden="true">
          <span className="countdown-num">{big}</span>
          <span className="countdown-unit">{c.daysLeft === 1 ? "day to go" : c.daysLeft === 0 ? "it's today" : c.daysLeft < 0 ? "event over" : "days to go"}</span>
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {/* Share link + QR */}
        <div className="rounded-xl border border-line bg-raised p-4">
          <div className={`flex gap-4 ${bigQr ? "flex-col items-center" : "items-start"}`}>
            <button
              type="button"
              onClick={() => setBigQr((v) => !v)}
              disabled={!qr}
              aria-label={bigQr ? "Make the QR code smaller" : "Enlarge the QR code for scanning"}
              title={bigQr ? "Smaller" : "Tap to enlarge for scanning"}
              className="qr-frame shrink-0 transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98]"
            >
              {qr ? (
                // eslint-disable-next-line @next/next/no-img-element -- generated data URL
                <img
                  src={qr}
                  alt="QR code that opens the day-of plan"
                  width={bigQr ? 288 : 144}
                  height={bigQr ? 288 : 144}
                  className={`animate-pop transition-[width,height] duration-300 ${bigQr ? "h-72 w-72" : "h-36 w-36"}`}
                />
              ) : (
                <div className="skeleton h-36 w-36" />
              )}
            </button>
            <div className="min-w-0">
              <h3 className="flex items-center gap-2 text-[14px] font-semibold text-ink">
                <span className="kit-icon"><Icon name="phone" className="h-4 w-4" /></span>
                Day-of plan on any phone
              </h3>
              <p className="mt-1 text-[12.5px] leading-relaxed text-ink-3">
                Scan or send the link. The whole plan lives inside the link, so nothing is stored on a server. Tap the code to
                enlarge it.
              </p>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <input readOnly value={link ?? "Creating link…"} aria-label="Share link" onFocus={(e) => e.currentTarget.select()} className="input h-9 min-w-0 flex-1 font-mono text-[12px]" />
            <button type="button" disabled={!link} onClick={() => void share()} className="btn btn-primary btn-sm h-9 shrink-0">
              {copied === "link" ? (
                <>
                  <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.25} /> Copied
                </>
              ) : (
                <>
                  <Icon name="share" className="h-3.5 w-3.5" /> Share
                </>
              )}
            </button>
          </div>
          {link ? (
            <a href={link} target="_blank" rel="noreferrer" className="mt-2 inline-block text-[12.5px] font-medium text-brand-accent underline-offset-4 hover:underline">
              Preview the shared page <Icon name="external" className="inline h-3 w-3 align-[-1px]" />
            </a>
          ) : null}
        </div>

        {/* WhatsApp checklist */}
        <div className="flex min-w-0 flex-col rounded-xl border border-line bg-raised p-4">
          <h3 className="flex items-center gap-2 text-[14px] font-semibold text-ink">
            <span className="kit-icon kit-icon-ok"><Icon name="chat" className="h-4 w-4" /></span>
            Checklist for the group chat
          </h3>
          <p className="mt-1 text-[12.5px] text-ink-3">The final week, the day before and event day — formatted for WhatsApp.</p>
          <pre className="wa-preview mt-3 max-h-36 flex-1 overflow-y-auto whitespace-pre-wrap rounded-lg p-3 text-[12px] leading-relaxed">{wa}</pre>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void copy(wa, "wa")} className="btn btn-primary btn-sm">
              {copied === "wa" ? (
                <>
                  <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.25} /> Copied
                </>
              ) : (
                <>
                  <Icon name="copy" className="h-3.5 w-3.5" /> Copy for WhatsApp
                </>
              )}
            </button>
            <a href={`https://wa.me/?text=${encodeURIComponent(wa)}`} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
              Open WhatsApp <Icon name="external" className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
