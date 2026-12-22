export function firstNameOf(value?: string | null): string | null {
  const v = (value ?? "").trim();
  if (!v) return null;
  return v.split(/\s+/)[0] ?? null;
}

export type NameInput = {
  first_name?: string | null;
  last_name?: string | null;
  full_name?: string | null;
};

/**
 * Single source of truth for derived name fields.
 * full_name = first + last (when present); username = first name only.
 */
export function buildNameFields(input: NameInput) {
  const first = (input.first_name ?? "").trim() || firstNameOf(input.full_name) || null;
  const last = (input.last_name ?? "").trim() || null;
  const full = [first, last].filter(Boolean).join(" ").trim() || (input.full_name ?? "").trim() || null;
  return {
    first_name: first,
    last_name: last,
    full_name: full,
    username: first ?? firstNameOf(full),
  };
}
