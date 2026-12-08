import { create } from "zustand";
import { getHistory, deleteItem, togglePin, type ClipItem, type HistoryPage } from "../lib/api";
import { parseQuery } from "../lib/parseQuery";

/** Busca uma página aplicando os filtros atuais (busca livre + tipo + grupo). */
function fetchPage(rawQuery: string, groupFilter: number | null, page: number): Promise<HistoryPage> {
  const { search, typeFilter } = parseQuery(rawQuery);
  return getHistory(page, search, typeFilter, groupFilter ?? undefined);
}

/** Invalida respostas pendentes: só a última busca pode alterar a lista. */
let searchSeq = 0;

interface HistoryState {
  items: ClipItem[];
  page: number;
  hasMore: boolean;
  isLoading: boolean;
  rawQuery: string;
  groupFilter: number | null;
  selectedIndex: number;
  setQuery: (raw: string) => void;
  setGroupFilter: (groupId: number | null) => void;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
  remove: (id: number) => Promise<void>;
  togglePinned: (id: number) => Promise<void>;
  moveSelection: (delta: number) => void;
  setSelectedIndex: (index: number) => void;
}

export const useHistory = create<HistoryState>((set, get) => ({
  items: [],
  page: 0,
  hasMore: true,
  isLoading: false,
  rawQuery: "",
  groupFilter: null,
  selectedIndex: 0,

  // Toda digitação reseta a paginação para a página 0 (spec §4).
  setQuery: (raw) => {
    set({ rawQuery: raw, page: 0, hasMore: true });
    void get().refresh();
  },

  setGroupFilter: (groupId) => {
    set({ groupFilter: groupId, page: 0, hasMore: true });
    void get().refresh();
  },

  refresh: async () => {
    const { rawQuery, groupFilter } = get();
    const seq = ++searchSeq;
    set({ isLoading: true });
    try {
      const result = await fetchPage(rawQuery, groupFilter, 0);
      if (seq !== searchSeq) return;
      set({ items: result.items, page: 1, hasMore: result.hasMore, selectedIndex: 0 });
    } finally {
      if (seq === searchSeq) set({ isLoading: false });
    }
  },

  // Próxima página; a flag isLoading bloqueia requisições concorrentes (debounce).
  loadMore: async () => {
    const { isLoading, hasMore, page, rawQuery, groupFilter } = get();
    if (isLoading || !hasMore) return;
    const seq = searchSeq;
    set({ isLoading: true });
    try {
      const result = await fetchPage(rawQuery, groupFilter, page);
      if (seq !== searchSeq) return;
      set((state) => ({
        items: [...state.items, ...result.items.filter((n) => !state.items.some((i) => i.id === n.id))],
        page: state.page + 1,
        hasMore: result.hasMore,
      }));
    } finally {
      if (seq === searchSeq) set({ isLoading: false });
    }
  },

  remove: async (id) => {
    await deleteItem(id);
    set((state) => {
      const items = state.items.filter((i) => i.id !== id);
      return {
        items,
        selectedIndex: Math.max(0, Math.min(state.selectedIndex, items.length - 1)),
        // O deslocamento das páginas mudou: relê a última carregada (loadMore descarta repetidos).
        page: Math.max(0, state.page - 1),
      };
    });
  },

  togglePinned: async (id) => {
    const pinned = await togglePin(id);
    set((state) => ({
      items: state.items
        .map((i) => (i.id === id ? { ...i, pinned } : i))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.timestamp - a.timestamp),
    }));
  },

  // Navegação por setas (↑/↓) na lista, com clamp nos limites.
  moveSelection: (delta) => {
    set((state) => {
      if (state.items.length === 0) return state;
      const next = Math.min(Math.max(state.selectedIndex + delta, 0), state.items.length - 1);
      return { selectedIndex: next };
    });
  },

  setSelectedIndex: (index) => set({ selectedIndex: index }),
}));
