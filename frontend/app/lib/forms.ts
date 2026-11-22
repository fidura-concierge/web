/** Form input → number: "" or junk → NaN so validation reports it; "2,000" → 2000. */
export const toNumber = (v: unknown) =>
  v === "" || v === null || v === undefined ? Number.NaN : Number(String(v).replace(/[,\s]/g, ""));

export const isCount = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/** "1 hour", "3 hours" */
export const hoursLabel = (n: number) => `${n} ${n === 1 ? "hour" : "hours"}`;

/** Shared message for 5-digit ZIP codes. */
export const ZIP_MESSAGE = "Enter a 5-digit ZIP code.";
