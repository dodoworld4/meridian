import { create } from "zustand";

interface UiState {
  /** When set, the campaign detail page should auto-start the research loop on mount */
  autoResearchCampaignId: string | null;
  setAutoResearch: (id: string | null) => void;
}

export const useUiStore = create<UiState>((set) => ({
  autoResearchCampaignId: null,
  setAutoResearch: (id) => set({ autoResearchCampaignId: id }),
}));
