import { create } from 'zustand';

interface ProgressStore {
  isLazyLoading: boolean;
  startLoading: () => void;
  stopLoading: () => void;
}

export const useProgressStore = create<ProgressStore>((set) => ({
  isLazyLoading: false,
  startLoading: () => set({ isLazyLoading: true }),
  stopLoading: () => set({ isLazyLoading: false }),
}));
