import { create } from 'zustand';

export type ToastKind = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

interface ToastState {
  items: ToastItem[];
  push(message: string, kind?: ToastKind): void;
  dismiss(id: number): void;
}

let next = 1;

export const useToast = create<ToastState>((set, get) => ({
  items: [],
  push: (message, kind = 'success') => {
    const id = next++;
    set({ items: [...get().items.slice(-2), { id, message, kind }] });
    setTimeout(() => get().dismiss(id), kind === 'error' ? 6000 : 3200);
  },
  dismiss: (id) => set({ items: get().items.filter((t) => t.id !== id) }),
}));

export const toast = (message: string, kind?: ToastKind) => useToast.getState().push(message, kind);
