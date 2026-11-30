"use client";

import { useActionState } from "react";
import type { CostState } from "@/app/plans/actions";

type Summary = { total: string; notAtAldi: number; unpriced: number; date: string };

/**
 * "Kosten bei Aldi schätzen": total of the open items at Aldi Suisse prices, labelled as an
 * estimate. Editors can (re)start the lookup; it takes a moment because the AI searches the shop.
 */
export function CostEstimate({ estimate, summary }: { estimate?: () => Promise<CostState>; summary: Summary | null }) {
  const [state, action, pending] = useActionState(async () => (estimate ? estimate() : null), null);

  return (
    <section className="cost-estimate" aria-live="polite">
      {summary ? (
        <p className="cost-total">
          <span>Geschätzt bei Aldi Suisse</span>
          <strong>{summary.total}</strong>
        </p>
      ) : (
        <p className="cost-total muted">Was kostet der Einkauf ungefähr?</p>
      )}
      {summary && (
        <p className="hint" style={{ margin: 0 }}>
          Stand {summary.date} · Schätzung der KI nach den Preisen auf aldi-suisse.ch
          {summary.notAtAldi > 0 && ` · ${summary.notAtAldi} Artikel nicht bei Aldi`}
          {summary.unpriced > 0 && ` · ${summary.unpriced} neue Artikel noch ohne Preis`}
        </p>
      )}
      {state && <p className={`notice ${state.ok ? "success" : "error"}`}>{state.message}</p>}
      {estimate && (
        <form action={action}>
          <button type="submit" className={summary ? "secondary btn-small" : "btn-small"} disabled={pending}>
            {pending ? "Sucht Preise auf aldi-suisse.ch…" : summary ? "Neu schätzen" : "Kosten bei Aldi schätzen"}
          </button>
        </form>
      )}
    </section>
  );
}
