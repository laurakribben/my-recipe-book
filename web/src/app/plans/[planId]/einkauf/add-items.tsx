"use client";

import { useFormStatus } from "react-dom";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}>
      {pending ? "Wird einsortiert…" : "Hinzufügen"}
    </button>
  );
}

/**
 * One field at the top of the list: type, press Enter. The AI sorts the item into its aisle.
 * Pasted lines (or Shift+Enter) become several items.
 */
export function AddItems({ action }: { action: (formData: FormData) => Promise<void> }) {
  return (
    <form action={action} className="add-items">
      <label className="visually-hidden" htmlFor="add-item">
        Neuer Eintrag
      </label>
      <textarea
        id="add-item"
        name="text"
        rows={1}
        required
        autoComplete="off"
        enterKeyHint="done"
        placeholder="Neuer Eintrag…"
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }
        }}
      />
      <Submit />
    </form>
  );
}
