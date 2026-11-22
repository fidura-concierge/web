import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";

import type { ServiceSlug } from "~/api/client";

/**
 * Saved progress per service: questionnaire answers and the chosen arrival
 * window. Kept in sessionStorage so Back, refresh and questionnaire ⇄ checkout
 * keep selections, and it's gone when the tab closes. Contact details,
 * addresses and payment data are never stored here.
 */
export type Draft = {
  /** Form values as typed — possibly incomplete. */
  answers?: Record<string, unknown>;
  /** ISO start of the chosen arrival window. */
  slotStart?: string;
};

type DraftState = {
  drafts: Partial<Record<ServiceSlug, Draft>>;
  setAnswers: (slug: ServiceSlug, answers: Record<string, unknown>) => void;
  setSlot: (slug: ServiceSlug, slotStart: string | undefined) => void;
  clear: (slug: ServiceSlug) => void;
};

/** sessionStorage that degrades to no persistence when storage is blocked. */
const safeSessionStorage: StateStorage = {
  getItem: (name) => {
    try {
      return sessionStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      sessionStorage.setItem(name, value);
    } catch {
      // Private mode or blocked storage: keep working in memory.
    }
  },
  removeItem: (name) => {
    try {
      sessionStorage.removeItem(name);
    } catch {
      // ignore
    }
  },
};

export const useDraftStore = create<DraftState>()(
  persist(
    (set) => ({
      drafts: {},
      setAnswers: (slug, answers) =>
        set((s) => ({ drafts: { ...s.drafts, [slug]: { ...s.drafts[slug], answers } } })),
      setSlot: (slug, slotStart) =>
        set((s) => ({ drafts: { ...s.drafts, [slug]: { ...s.drafts[slug], slotStart } } })),
      clear: (slug) =>
        set((s) => {
          const { [slug]: _, ...rest } = s.drafts;
          return { drafts: rest };
        }),
    }),
    { name: "fidura-drafts", version: 1, storage: createJSONStorage(() => safeSessionStorage) },
  ),
);

export function useDraft(slug: ServiceSlug): Draft {
  return useDraftStore((s) => s.drafts[slug]) ?? EMPTY;
}

const EMPTY: Draft = {};
