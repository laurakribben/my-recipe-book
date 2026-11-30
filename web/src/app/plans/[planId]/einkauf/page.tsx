import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit } from "@/lib/books";
import { getPlanForUser, type ShoppingItem } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import {
  addShoppingItems,
  clearShoppingItems,
  estimateShoppingCosts,
  deleteShoppingItem,
  restoreShoppingItem,
  setItemChecked,
} from "../../actions";
import { ConfirmButton } from "@/components/confirm-button";
import { ShoppingList } from "./shopping-list";
import { CostEstimate } from "./cost-estimate";
import { KeepScreenOn } from "@/components/keep-screen-on";

export const metadata: Metadata = { title: "Einkaufsliste" };
// Looking up prices on aldi-suisse.ch can take a while.
export const maxDuration = 120;

type Props = { params: Promise<{ planId: string }>; searchParams: Promise<{ ok?: string; error?: string }> };

export default async function ShoppingPage(props: Props) {
  const { planId } = await props.params;
  const { ok, error } = await props.searchParams;
  const access = await getPlanForUser(planId);
  if (!access) notFound();
  const { plan, role } = access;
  const editable = canEdit(role);

  const supabase = await createClient();
  const { data } = await supabase
    .from("shopping_items")
    .select(
      "id, text, checked, entry_id, source, aisle, staple, price_chf, price_status, price_note, priced_at, created_at",
    )
    .eq("plan_id", plan.id)
    .order("created_at");
  const items = ((data ?? []) as ShoppingItem[]).map((i) => ({
    ...i,
    price_chf: i.price_chf === null ? null : Number(i.price_chf),
  }));

  // When pantry staples on the list were last bought (ticked off), to judge what's still at home.
  const staples = [...new Set(items.filter((i) => i.staple && !i.checked).map((i) => i.staple!))];
  const { data: purchases } = staples.length
    ? await supabase
        .from("shopping_purchases")
        .select("staple, text, bought_at")
        .eq("plan_id", plan.id)
        .in("staple", staples)
        .order("bought_at", { ascending: false })
        .limit(300)
    : { data: [] };
  const lastBought: Record<string, string> = {};
  for (const p of purchases ?? []) {
    if (!lastBought[p.staple]) lastBought[p.staple] = `zuletzt gekauft ${daysAgo(p.bought_at)}: ${p.text}`;
  }

  // Aldi Suisse estimate of the open items (prices are stored once per row).
  const open = items.filter((i) => !i.checked);
  const priced = open.filter((i) => i.price_status);
  const total = open.reduce((sum, i) => sum + (i.price_chf ?? 0), 0);
  const notAtAldi = open.filter((i) => i.price_status === "not_at_aldi").length;
  const unpriced = open.filter((i) => !i.price_status).length;
  const pricedAt =
    priced
      .map((i) => i.priced_at!)
      .sort()
      .at(-1) ?? null;

  return (
    <div className="narrow">
      <p className="small">
        <Link href={`/plans/${plan.id}`}>← {plan.name}</Link>
      </p>
      <h1>Einkaufsliste</h1>
      {ok && <p className="notice success">{ok}</p>}
      {error && <p className="notice error">{error}</p>}

      <KeepScreenOn />
      {open.length > 0 && (
        <CostEstimate
          estimate={editable ? estimateShoppingCosts.bind(null, plan.id) : undefined}
          summary={
            priced.length > 0
              ? {
                  total: total.toLocaleString("de-CH", { style: "currency", currency: "CHF" }),
                  notAtAldi,
                  unpriced,
                  date: new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long" }).format(new Date(pricedAt!)),
                }
              : null
          }
        />
      )}

      <ShoppingList
        items={items}
        lastBought={lastBought}
        editable={editable}
        setChecked={setItemChecked.bind(null, plan.id)}
        remove={deleteShoppingItem.bind(null, plan.id)}
        restore={restoreShoppingItem.bind(null, plan.id)}
      />

      {editable && (
        <>
          <h2>Hinzufügen</h2>
          <form action={addShoppingItems.bind(null, plan.id)} className="stack">
            <textarea name="text" rows={3} placeholder={"z. B. Klopapier\nKaffee"} style={{ minHeight: "5rem" }} />
            <span className="hint">Ein Eintrag pro Zeile.</span>
            <button type="submit" className="secondary">
              Hinzufügen
            </button>
          </form>

          {items.length > 0 && (
            <div className="row" style={{ marginTop: "2rem" }}>
              <form action={clearShoppingItems.bind(null, plan.id, true)}>
                <button type="submit" className="secondary">
                  Erledigte entfernen
                </button>
              </form>
              <form action={clearShoppingItems.bind(null, plan.id, false)}>
                <ConfirmButton
                  label="Ganze Liste leeren"
                  question="Alle Einträge entfernen?"
                  confirmLabel="Ja, leeren"
                />
              </form>
            </div>
          )}
        </>
      )}
      <p className="hint" style={{ marginTop: "1.5rem" }}>
        Rezepte kommen über „Einkaufsliste für diese Woche“ im Wochenplan auf die Liste. Die Liste ist mit allen
        Mitgliedern des Plans geteilt.
      </p>
    </div>
  );
}

/** "heute", "gestern", "vor 12 Tagen", "vor 3 Wochen" */
function daysAgo(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "heute";
  if (days === 1) return "gestern";
  if (days < 21) return `vor ${days} Tagen`;
  if (days < 70) return `vor ${Math.round(days / 7)} Wochen`;
  return `vor ${Math.round(days / 30)} Monaten`;
}
