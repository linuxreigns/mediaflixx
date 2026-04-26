"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Profile } from "./types";

interface ProfileContextType {
  currentProfile: Profile | null;
  setCurrentProfile: (profile: Profile | null) => void;
  profiles: Profile[];
  setProfiles: (profiles: Profile[]) => void;
}

const ProfileContext = createContext<ProfileContextType | undefined>(undefined);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [currentProfile, setCurrentProfile] = useState<Profile | null>(() => {
    if (typeof window === "undefined") {
      return null;
    }

    const stored = localStorage.getItem("mediaflix_profile");
    if (!stored) {
      return null;
    }

    try {
      return JSON.parse(stored) as Profile;
    } catch {
      localStorage.removeItem("mediaflix_profile");
      return null;
    }
  });
  const [profiles, setProfiles] = useState<Profile[]>([]);

  const handleSetCurrentProfile = useCallback((profile: Profile | null) => {
    setCurrentProfile(profile);
    if (profile) {
      localStorage.setItem("mediaflix_profile", JSON.stringify(profile));
    } else {
      localStorage.removeItem("mediaflix_profile");
    }
  }, []);

  const value = useMemo(
    () => ({
      currentProfile,
      setCurrentProfile: handleSetCurrentProfile,
      profiles,
      setProfiles,
    }),
    [currentProfile, handleSetCurrentProfile, profiles],
  );

  return (
    <ProfileContext.Provider value={value}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const context = useContext(ProfileContext);
  if (!context) {
    throw new Error("useProfile must be used within a ProfileProvider");
  }
  return context;
}
