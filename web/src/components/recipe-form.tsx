"use client";

import { useActionState, useState } from "react";
import { ingredientsToText, SOURCE_TYPE_LABELS, SOURCE_TYPES, stepBasis, type RecipeDraft } from "@/lib/recipe";
import { shrinkImage } from "@/lib/shrink-image";
import { BASIS_LABELS, NUTRIENTS, NUTRITION_BASES, NUTRITION_SOURCES, SOURCE_LABELS } from "@/lib/nutrition";
import type { SaveState } from "@/app/recipes/actions";

type Props = {
  draft: RecipeDraft;
  action: (prev: SaveState, formData: FormData) => Promise<SaveState>;
  submitLabel: string;
};

/** Edit form for all recipe fields. Ingredients and steps are edited as text, one per line. */
export function RecipeForm({ draft, action, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState(async (prev: SaveState, formData: FormData) => {
    const file = formData.get("image");
    if (file instanceof File && file.size > 0) formData.set("image", await shrinkImage(file));
    return action(prev, formData);
  }, null);
  const [incomplete, setIncomplete] = useState(draft.status === "incomplete");

  return (
    <form action={formAction} className="recipe-form">
      {/* Lets saving reuse the AI's per-step ingredient lists if ingredients and steps are unchanged. */}
      <input type="hidden" name="step_basis" value={stepBasis(draft.ingredients, draft.steps)} />
      <input type="hidden" name="step_ingredients" value={JSON.stringify(draft.step_ingredients)} />

      <fieldset className="form-section">
        <legend>Grunddaten</legend>
        <label className="field">
          <span>Titel</span>
          <input type="text" name="title" defaultValue={draft.title} required maxLength={200} />
        </label>
        <div className="grid-2">
          <label className="field">
            <span>Portionen</span>
            <input type="text" name="servings" defaultValue={draft.servings} maxLength={50} />
          </label>
          <label className="field">
            <span>Vorbereitung</span>
            <input type="text" name="prep_time" defaultValue={draft.prep_time} maxLength={50} placeholder="z. B. 15 Min." />
          </label>
          <label className="field">
            <span>Back-/Kochzeit</span>
            <input type="text" name="cook_time" defaultValue={draft.cook_time} maxLength={50} />
          </label>
          <label className="field">
            <span>Gesamt</span>
            <input type="text" name="total_time" defaultValue={draft.total_time} maxLength={50} />
          </label>
        </div>
        <label className="field">
          <span>Schlagwörter</span>
          <input type="text" name="tags" defaultValue={draft.tags.join(", ")} placeholder="z. B. Kuchen, Herbst" />
          <span className="hint">Durch Kommas getrennt.</span>
        </label>
      </fieldset>

      <fieldset className="form-section">
        <legend>Zutaten</legend>
        <label className="field">
          <span className="visually-hidden">Zutaten</span>
          <textarea name="ingredients" defaultValue={ingredientsToText(draft.ingredients)} rows={10} />
          <span className="hint">Eine Zutat pro Zeile. Zwischenüberschriften mit # davor, z. B. „# Teig“.</span>
        </label>
      </fieldset>

      <fieldset className="form-section">
        <legend>Nährwerte</legend>
        <div className="nutrition-fields">
          {NUTRIENTS.map((n) => (
            <label key={n.key} className="field">
              <span>
                {n.label} ({n.unit})
              </span>
              <input
                type="text"
                inputMode="decimal"
                name={`nutrition_${n.key}`}
                defaultValue={draft.nutrition?.[n.key] != null ? String(draft.nutrition[n.key]).replace(".", ",") : ""}
                pattern="[0-9]+([.,][0-9]+)?"
                title="Eine Zahl, z. B. 12,5"
              />
            </label>
          ))}
        </div>
        <div className="grid-2">
          <label className="field">
            <span>Bezug</span>
            <select name="nutrition_basis" defaultValue={draft.nutrition?.basis ?? "portion"}>
              {NUTRITION_BASES.map((b) => (
                <option key={b} value={b}>
                  {BASIS_LABELS[b]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Herkunft</span>
            <select name="nutrition_source" defaultValue={draft.nutrition?.source ?? "eigene"}>
              {NUTRITION_SOURCES.map((x) => (
                <option key={x} value={x}>
                  {SOURCE_LABELS[x]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <span className="hint">Leer lassen, wenn unbekannt. Geschätzte Werte werden im Rezept als Schätzung gekennzeichnet.</span>
      </fieldset>

      <fieldset className="form-section">
        <legend>Zubereitung</legend>
        <label className="field">
          <span className="visually-hidden">Zubereitung</span>
          <textarea name="steps" defaultValue={draft.steps.join("\n")} rows={10} />
          <span className="hint">Ein Schritt pro Zeile.</span>
        </label>
        <label className="field">
          <span>Am Vortag vorbereiten</span>
          <input
            type="text"
            name="prep_ahead"
            defaultValue={draft.prep_ahead ?? ""}
            maxLength={500}
            placeholder="z. B. Kichererbsen über Nacht einweichen"
          />
          <span className="hint">Leer lassen, wenn alles am selben Tag geht. Steht das Rezept morgen im Plan, erinnert die Startseite heute daran.</span>
        </label>
        {draft.prep_ahead !== null && <input type="hidden" name="prep_ahead_known" value="1" />}
        <label className="field">
          <span>Notizen</span>
          <textarea name="notes" defaultValue={draft.notes} rows={4} />
        </label>
      </fieldset>

      <fieldset className="form-section">
        <legend>Bild & Quelle</legend>
        <ImageField draft={draft} />
        <label className="field">
          <span>Link zur Quelle</span>
          <input type="url" name="source_url" defaultValue={draft.source_url} placeholder="https://…" />
        </label>
        <div className="grid-2">
          <label className="field">
            <span>Art der Quelle</span>
            <select name="source_type" defaultValue={draft.source_type}>
              {SOURCE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {SOURCE_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Autor:in</span>
            <input type="text" name="source_author" defaultValue={draft.source_author} maxLength={200} />
          </label>
        </div>
      </fieldset>

      <fieldset className="form-section">
        <legend>Status & Sichtbarkeit</legend>
        <div className="field">
          <label className="row">
            <input type="checkbox" name="incomplete" checked={incomplete} onChange={(e) => setIncomplete(e.target.checked)} />
            Rezept ist unvollständig
          </label>
          {incomplete && (
            <label className="field" style={{ marginTop: "0.5rem" }}>
              <span>Was fehlt?</span>
              <textarea name="missing" defaultValue={draft.missing} rows={3} />
            </label>
          )}
        </div>
        <label className="field">
          <span>Sichtbarkeit</span>
          <select name="visibility" defaultValue={draft.visibility}>
            <option value="private">Privat – nur Mitglieder dieses Buchs</option>
            <option value="public">Öffentlich – alle mit dem Link</option>
          </select>
        </label>
      </fieldset>

      {/* Stays at the bottom of the screen while scrolling through the form. */}
      <div className="form-savebar">
        {state?.error && <p className="notice error">{state.error}</p>}
        <button type="submit" disabled={pending}>
          {pending ? "Wird gespeichert…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

/**
 * Picture of the recipe: shows the current (or suggested) picture and lets the user
 * upload a new one, keep the picture from the source website, or remove it, and say
 * where the picture is from.
 */
function ImageField({ draft }: { draft: RecipeDraft }) {
  const currentUrl = draft.image_url;
  const suggestedUrl = draft.suggested_image_url;
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [remove, setRemove] = useState(false);
  const [useSuggested, setUseSuggested] = useState(Boolean(suggestedUrl) && !currentUrl);
  const [credit, setCredit] = useState(draft.image_credit);
  const [sourceUrl, setSourceUrl] = useState(draft.image_source_url);

  // The credit filled in for the website's picture doesn't belong to another picture.
  const websiteCredit = useSuggested ? { credit: draft.image_credit, url: draft.image_source_url } : null;
  function dropWebsiteCredit() {
    if (websiteCredit && credit === websiteCredit.credit && sourceUrl === websiteCredit.url) {
      setCredit("");
      setSourceUrl("");
    }
  }

  const preview = fileUrl ?? (currentUrl && !remove ? currentUrl : !currentUrl && useSuggested ? suggestedUrl : null);

  return (
    <div className="field">
      <span>Bild</span>
      {preview && (
        // A plain <img>: the preview can come from any website or from a local file.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="" className="image-preview" />
      )}
      <input
        type="file"
        name="image"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (fileUrl) URL.revokeObjectURL(fileUrl);
          setFileUrl(file ? URL.createObjectURL(file) : null);
          if (file) {
            dropWebsiteCredit();
            setUseSuggested(false);
          }
        }}
      />
      {suggestedUrl && !currentUrl && !fileUrl && (
        <label className="row small" style={{ marginTop: "0.5rem" }}>
          <input
            type="checkbox"
            checked={useSuggested}
            onChange={(e) => {
              if (e.target.checked) {
                setCredit(draft.image_credit);
                setSourceUrl(draft.image_source_url);
              } else {
                dropWebsiteCredit();
              }
              setUseSuggested(e.target.checked);
            }}
          />
          Vorgeschlagenes Bild übernehmen
        </label>
      )}
      {useSuggested && <input type="hidden" name="use_suggested_image" value="1" />}
      <input type="hidden" name="suggested_image_url" value={suggestedUrl} />
      {currentUrl && !fileUrl && (
        <label className="row small" style={{ marginTop: "0.5rem" }}>
          <input type="checkbox" name="remove_image" checked={remove} onChange={(e) => setRemove(e.target.checked)} />
          Bild entfernen
        </label>
      )}
      <span className="hint">
        {suggestedUrl && !currentUrl
          ? "Vorschlag von der Quellseite oder ein Foto, das die KI auf einer Rezeptseite gefunden hat. Ein eigenes Bild ersetzt ihn."
          : currentUrl
            ? "Ein neues Bild ersetzt das bisherige."
            : "Ohne eigenes Bild sucht die KI nach dem Speichern ein passendes Foto im Web."}
      </span>

      {preview && (
        <div className="grid-2" style={{ marginTop: "0.75rem" }}>
          <label className="field">
            <span>Bildquelle</span>
            <input
              type="text"
              name="image_credit"
              value={credit}
              onChange={(e) => setCredit(e.target.value)}
              maxLength={200}
              placeholder="z. B. Eigenes Foto, @name"
            />
          </label>
          <label className="field">
            <span>Link zur Bildquelle (optional)</span>
            <input
              type="url"
              name="image_source_url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://…"
            />
          </label>
        </div>
      )}
    </div>
  );
}
