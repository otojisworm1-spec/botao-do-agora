/**
 * Rotating, personalized copy. Never hardcode a user's name anywhere else:
 * use {name} in the templates and let `renderMessage` fill it in.
 */
export type MessageKind = "header" | "popup" | "encouragement";

const HEADER: string[] = [
  "Bom te ver novamente{, name}.",
  "Olá{, name} 👋",
  "Bem-vindo de volta!",
  "Pronto para cuidar um pouco de você hoje?",
  "Que bom ter você aqui novamente{, name}.",
];

const POPUP: string[] = [
  "{Name}reserve alguns minutos para você.",
  "Sua próxima atividade está esperando por você.",
  "Continue de onde parou.",
  "Cada pequena pausa faz diferença.",
  "Você já cuidou de si hoje?",
  "Respire. Você está aqui.",
  "Seu progresso acontece um passo de cada vez.",
];

const ENCOURAGEMENT: string[] = [
  "Hoje pode ser um ótimo momento para desacelerar.",
  "Mesmo poucos minutos podem mudar o restante do seu dia.",
  "Você não precisa fazer tudo agora.",
  "Comece apenas pela próxima atividade.",
  "Sua saúde mental merece alguns minutos do seu dia.",
  "Estamos felizes em acompanhar sua jornada.",
];

const POOLS: Record<MessageKind, string[]> = {
  header: HEADER,
  popup: POPUP,
  encouragement: ENCOURAGEMENT,
};

/**
 * Placeholders:
 *  {, name} -> ", João"  (removed when no name)
 *  {Name}   -> "João, "  (removed when no name)
 *  {name}   -> "João"    (removed when no name)
 */
export function renderMessage(template: string, name?: string | null): string {
  const n = (name ?? "").trim();
  return template
    .replace(/\{,\s*name\}/g, n ? `, ${n}` : "")
    .replace(/\{Name\}/g, n ? `${n}, ` : "")
    .replace(/\{name\}/g, n)
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function pickMessage(kind: MessageKind, name?: string | null, seed?: number): string {
  const pool = POOLS[kind];
  const idx = seed === undefined
    ? Math.floor(Math.random() * pool.length)
    : Math.abs(Math.floor(seed)) % pool.length;
  return renderMessage(pool[idx], name);
}

export function messageCount(kind: MessageKind) {
  return POOLS[kind].length;
}
