import { createPersistedStore, usePersisted } from "./persisted-store";

const EMPTY: string[] = [];

export const shortlistStore = createPersistedStore<string[]>({
  key: "kj.shortlist",
  version: 1,
  empty: EMPTY,
  seed: () => [],
});

export function useShortlist(): string[] {
  return usePersisted(shortlistStore);
}

export function toggleShortlist(sku: string) {
  shortlistStore.set((list) => (list.includes(sku) ? list.filter((s) => s !== sku) : [...list, sku]));
}

export function removeFromShortlist(sku: string) {
  shortlistStore.set((list) => list.filter((s) => s !== sku));
}

export function clearShortlist() {
  shortlistStore.set([]);
}
