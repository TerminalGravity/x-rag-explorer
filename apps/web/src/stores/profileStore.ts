import { create } from 'zustand';

interface Profile {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  followerCount: number;
  followingCount: number;
  profileImageUrl?: string;
  addedAt: Date;
  lastScrapedAt?: Date;
  scrapingStatus: 'pending' | 'in_progress' | 'completed' | 'failed';
}

interface ProfileStore {
  profiles: Profile[];
  addProfile: (profile: Omit<Profile, 'id' | 'addedAt'>) => void;
  removeProfile: (id: string) => void;
  updateProfile: (id: string, updates: Partial<Profile>) => void;
  setProfiles: (profiles: Profile[]) => void;
}

export const useProfileStore = create<ProfileStore>((set) => ({
  profiles: [],

  addProfile: (profile) =>
    set((state) => ({
      profiles: [
        ...state.profiles,
        {
          ...profile,
          id: crypto.randomUUID(),
          addedAt: new Date(),
        },
      ],
    })),

  removeProfile: (id) =>
    set((state) => ({
      profiles: state.profiles.filter((p) => p.id !== id),
    })),

  updateProfile: (id, updates) =>
    set((state) => ({
      profiles: state.profiles.map((p) =>
        p.id === id ? { ...p, ...updates } : p
      ),
    })),

  setProfiles: (profiles) => set({ profiles }),
}));
