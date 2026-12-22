/** Accent options per language. First entry is the default for that language. */
export const ACCENTS: Record<string, { code: string; label: string }[]> = {
  "pt-BR": [{ code: "br", label: "Brazilian" }],
  "pt-PT": [{ code: "pt", label: "European Portuguese" }],
  "en-US": [{ code: "us", label: "American" }],
  "en-GB": [{ code: "gb", label: "British" }],
  "es-ES": [{ code: "es", label: "European Spanish" }],
  "es-MX": [{ code: "mx", label: "Latin American" }],
};

export function accentsFor(language: string) {
  if (ACCENTS[language]) return ACCENTS[language];
  if (language.startsWith("pt")) return ACCENTS["pt-BR"];
  if (language.startsWith("es")) return ACCENTS["es-ES"];
  return ACCENTS["en-US"];
}
