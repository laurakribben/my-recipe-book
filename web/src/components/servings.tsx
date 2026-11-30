"use client";

import { ResetIcon, ScaleIcon } from "@/components/icons";
import { useEffect, useState, useSyncExternalStore } from "react";
import { IconPopover } from "@/components/more-menu";
import type { IngredientGroup } from "@/lib/recipe";
import { FACTOR_STEPS, formatAmount, leadingAmount, scaleIngredient } from "@/lib/servings";

// The chosen factor per recipe lives in sessionStorage: it applies for this browser
// session (recipe page and cooking mode alike) and is never saved to the recipe.

const listeners = new Set<() => void>();
const memory = new Map<string, number>();
const key = (recipeId: string) => `servings-factor:${recipeId}`;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readFactor(recipeId: string): number {
  try {
    const n = Number(sessionStorage.getItem(key(recipeId)));
    return Number.isFinite(n) && n > 0 ? n : 1;
  } catch {
    return 1;
  }
}

function writeFactor(recipeId: string, factor: number) {
  try {
    if (factor === 1) sessionStorage.removeItem(key(recipeId));
    else sessionStorage.setItem(key(recipeId), String(factor));
  } catch {
    // Storage blocked: the change still applies until the page is left.
    memory.set(recipeId, factor);
  }
  listeners.forEach((l) => l());
}

/** The factor chosen for this recipe in this session (1 = as written). */
export function useServingsFactor(recipeId: string): [number, (f: number) => void] {
  const factor = useSyncExternalStore(
    subscribe,
    () => memory.get(recipeId) ?? readFactor(recipeId),
    () => 1,
  );
  return [factor, (f: number) => writeFactor(recipeId, f)];
}

/** "− 4 Portionen +" control; for recipes without a number of servings it changes a factor (×1½). */
export function ServingsControl({
  base,
  factor,
  onChange,
  ingredients = [],
}: {
  base: number | null;
  factor: number;
  onChange: (f: number) => void;
  /** Offers "nach Zutat umrechnen" for these ingredients (as written in the recipe). */
  ingredients?: IngredientGroup[];
}) {
  let label: string;
  let minus: number | null;
  let plus: number | null;

  if (base) {
    const servings = Math.round(base * factor * 100) / 100;
    label = `${formatAmount(servings, false)} ${servings === 1 ? "Portion" : "Portionen"}`;
    // Half servings from ½ to 50; from an odd value (after scaling by an ingredient), step to the next half.
    const halves = servings * 2;
    const down = (Number.isInteger(halves) ? halves - 1 : Math.floor(halves)) / 2;
    const up = (Number.isInteger(halves) ? halves + 1 : Math.ceil(halves)) / 2;
    minus = down >= 0.5 ? down / base : null;
    plus = up <= 50 ? up / base : null;
  } else {
    label = factor === 1 ? "Originalmenge" : `${formatAmount(factor, false)}-fache Menge`;
    minus = [...FACTOR_STEPS].reverse().find((f) => f < factor - 1e-9) ?? null;
    plus = FACTOR_STEPS.find((f) => f > factor + 1e-9) ?? null;
  }

  return (
    <div className="servings">
      <button
        type="button"
        className="secondary icon-button"
        onClick={() => minus && onChange(minus)}
        disabled={!minus}
        aria-label="Weniger"
      >
        −
      </button>
      <span aria-live="polite">{label}</span>
      <button
        type="button"
        className="secondary icon-button"
        onClick={() => plus && onChange(plus)}
        disabled={!plus}
        aria-label="Mehr"
      >
        +
      </button>
      {ingredients.length > 0 && <ScaleByIngredient ingredients={ingredients} onChange={onChange} />}
      {factor !== 1 && (
        <button
          type="button"
          className="secondary icon-button"
          onClick={() => onChange(1)}
          aria-label="Zurück zur Originalmenge"
          title="Zurück zur Originalmenge"
        >
          <ResetIcon />
        </button>
      )}
    </div>
  );
}

/**
 * Scale icon: pick an ingredient and enter how much of it you have (or want); the whole
 * recipe is scaled to match, e.g. "ich habe 300 g Mehl" for a recipe with 200 g.
 */
function ScaleByIngredient({
  ingredients,
  onChange,
}: {
  ingredients: IngredientGroup[];
  onChange: (f: number) => void;
}) {
  const options = ingredients
    .flatMap((g) => g.items)
    .map((item) => ({ item, parsed: leadingAmount(item) }))
    .filter((o): o is { item: string; parsed: { amount: number; rest: string } } => o.parsed !== null);
  const [index, setIndex] = useState(0);
  const [amount, setAmount] = useState("");
  if (options.length === 0) return null;
  const chosen = options[Math.min(index, options.length - 1)];

  return (
    <IconPopover icon={<ScaleIcon />} label="Nach einer Zutat umrechnen">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const n = Number(amount.replace(",", "."));
          if (n > 0) onChange(Math.min(n / chosen.parsed.amount, 50));
        }}
      >
        <p className="popover-title" style={{ margin: 0 }}>
          Nach einer Zutat umrechnen
        </p>
        <label className="field">
          <span>Zutat</span>
          <select value={index} onChange={(e) => setIndex(Number(e.target.value))}>
            {options.map((o, i) => (
              <option key={i} value={i}>
                {o.item}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Deine Menge</span>
          <span className="row" style={{ flexWrap: "nowrap" }}>
            <input
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={formatAmount(chosen.parsed.amount, false)}
              pattern="[0-9]+([.,][0-9]+)?"
              required
              style={{ maxWidth: "7rem" }}
            />
            <span className="muted">{chosen.parsed.rest.trim()}</span>
          </span>
        </label>
        <button type="submit">Umrechnen</button>
      </form>
    </IconPopover>
  );
}

export function scaleGroups(groups: IngredientGroup[], factor: number): IngredientGroup[] {
  if (factor === 1) return groups;
  return groups.map((g) => ({ ...g, items: g.items.map((i) => scaleIngredient(i, factor)) }));
}

/** Ingredients on the recipe page, with the servings control above them. */
export function RecipeIngredients({
  recipeId,
  base,
  ingredients,
  initialServings,
}: {
  recipeId: string;
  base: number | null;
  ingredients: IngredientGroup[];
  /** Servings planned in the meal plan (?portionen=): applied once when the page opens. */
  initialServings?: number | null;
}) {
  const [factor, setFactor] = useServingsFactor(recipeId);

  useEffect(() => {
    if (base && initialServings) writeFactor(recipeId, initialServings / base);
  }, [recipeId, base, initialServings]);
  const scaled = scaleGroups(ingredients, factor);

  return (
    <>
      {ingredients.length > 0 && (
        <ServingsControl base={base} factor={factor} onChange={setFactor} ingredients={ingredients} />
      )}
      {factor !== 1 && (
        <p className="hint">Mengen umgerechnet. Angaben in der Zubereitung gelten für die Originalmenge.</p>
      )}
      {ingredients.length === 0 && <p className="empty">Keine Zutaten eingetragen.</p>}
      {scaled.map((group, i) => (
        <div key={i}>
          {group.name && <h3>{group.name}</h3>}
          <ul>
            {group.items.map((item, j) => (
              <li key={j}>{item}</li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}
