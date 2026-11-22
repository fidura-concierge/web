const exact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const whole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** 23500 → "$235.00" */
export function formatCents(cents: number): string {
  return exact.format(cents / 100);
}

/** 23500 → "$235"; non-whole amounts keep their cents. */
export function formatCentsShort(cents: number): string {
  return cents % 100 === 0 ? whole.format(cents / 100) : exact.format(cents / 100);
}

/** 20000, 24000 → "$200 – $240" */
export function formatRange(lowCents: number, highCents: number): string {
  return `${formatCentsShort(lowCents)} – ${formatCentsShort(highCents)}`;
}
