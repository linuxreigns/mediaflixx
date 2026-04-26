"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useProfile } from "@/lib/profile-context";

export default function Home() {
  const router = useRouter();
  const { currentProfile } = useProfile();

  useEffect(() => {
    if (currentProfile) {
      router.push("/browse");
    } else {
      router.push("/profiles");
    }
  }, [currentProfile, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="animate-pulse">
        <svg
          className="w-32 h-12 text-primary"
          viewBox="0 0 200 50"
          fill="currentColor"
        >
          <text x="10" y="40" fontSize="36" fontWeight="bold">
            MediaFlix
          </text>
        </svg>
      </div>
    </div>
  );
}
