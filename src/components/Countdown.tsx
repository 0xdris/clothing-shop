"use client";
import { useEffect, useState } from "react";
// Counts down to the payment cutoff. The server computes the cutoff, so this only displays it.
export function Countdown({ cutoffIso, deliveryLabel }: { cutoffIso: string; deliveryLabel: string }) {
  const target = new Date(cutoffIso).getTime();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (now === null) return <span aria-hidden="true">&nbsp;</span>;
  const ms = Math.max(0, target - now);
  const d = Math.floor(ms / 86_400_000), h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000), s = Math.floor((ms % 60_000) / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <div className="countdown" role="timer" aria-label={`Time left to pay for ${deliveryLabel}`}>
      <span className="countdown__label">Pay before {deliveryLabel}</span>
      <span className="countdown__digits">
        {d > 0 && <span>{d}<small>d</small></span>}
        <span>{pad(h)}<small>h</small></span><span>{pad(m)}<small>m</small></span><span>{pad(s)}<small>s</small></span>
      </span>
    </div>
  );
}
