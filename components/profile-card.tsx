"use client";

import Image from "next/image";
import { User, Plus, Pencil } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Profile } from "@/lib/types";

interface ProfileCardProps {
  profile?: Profile;
  isAddNew?: boolean;
  isEditing?: boolean;
  onClick: () => void;
  onEdit?: () => void;
}

const avatarColors = [
  "from-red-500 to-orange-500",
  "from-blue-500 to-cyan-500",
  "from-green-500 to-emerald-500",
  "from-purple-500 to-pink-500",
  "from-yellow-500 to-amber-500",
  "from-teal-500 to-green-500",
];

export function ProfileCard({
  profile,
  isAddNew,
  isEditing,
  onClick,
  onEdit,
}: ProfileCardProps) {
  const colorIndex = profile
    ? Math.abs(profile.name.charCodeAt(0)) % avatarColors.length
    : 0;

  return (
    <div className="group flex flex-col items-center gap-3">
      <button
        onClick={onClick}
        className={cn(
          "relative w-28 h-28 md:w-36 md:h-36 rounded-md overflow-hidden transition-all duration-200",
          "border-2 border-transparent",
          "hover:border-foreground hover:scale-105",
          "focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-background"
        )}
      >
        {isAddNew ? (
          <div className="w-full h-full bg-muted flex items-center justify-center">
            <Plus className="w-12 h-12 text-muted-foreground" />
          </div>
        ) : profile?.avatar_url ? (
          <Image
            src={profile.avatar_url || "/placeholder.svg"}
            alt={profile.name}
            fill
            sizes="144px"
            className="object-cover"
            unoptimized
          />
        ) : (
          <div
            className={cn(
              "w-full h-full bg-gradient-to-br flex items-center justify-center",
              avatarColors[colorIndex]
            )}
          >
            <User className="w-12 h-12 md:w-16 md:h-16 text-white" />
          </div>
        )}

        {isEditing && profile && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit?.();
            }}
            className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <Pencil className="w-8 h-8 text-white" />
          </button>
        )}
      </button>

      <span
        className={cn(
          "text-sm md:text-base text-muted-foreground group-hover:text-foreground transition-colors",
          "max-w-28 md:max-w-36 truncate text-center"
        )}
      >
        {isAddNew ? "Add Profile" : profile?.name}
      </span>

      {profile?.is_kids && (
        <span className="text-xs px-2 py-0.5 bg-primary/20 text-primary rounded-full -mt-1">
          Kids
        </span>
      )}
    </div>
  );
}
