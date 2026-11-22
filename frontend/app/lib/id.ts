/**
 * Random 128-bit hex ID. Uses getRandomValues rather than randomUUID, which
 * only exists in secure contexts (HTTPS/localhost).
 */
export function randomId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
