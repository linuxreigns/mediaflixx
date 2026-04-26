"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play, Plus, ThumbsUp, ChevronDown } from "lucide-react";
import { cn, getMediaEpisodeInfo } from "@/lib/utils";
import type { Media } from "@/lib/types";

interface MediaCardProps {
  media: Media;
  size?: "default" | "large";
}

export function MediaCard({ media, size = "default" }: MediaCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const router = useRouter();
  const episodeInfo = getMediaEpisodeInfo(media);

  const sizeClasses = {
    default: "w-[160px] md:w-[200px]",
    large: "w-[200px] md:w-[280px]",
  };

  const aspectClasses = {
    default: "aspect-[2/3]",
    large: "aspect-video",
  };

  return (
    <div
      className={cn(
        "relative flex-shrink-0 cursor-pointer transition-transform duration-300",
        sizeClasses[size],
        isHovered && "z-20 scale-110"
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={() => router.push(`/browse/${media.id}`)}
    >
      <div
        className={cn(
          "relative rounded-md overflow-hidden",
          aspectClasses[size]
        )}
      >
        <Image
          src={size === "large" ? (media.backdrop_url || media.poster_url || "/placeholder.svg") : (media.poster_url || "/placeholder.svg")}
          alt={media.title}
          fill
          sizes={size === "large" ? "(max-width: 768px) 200px, 280px" : "(max-width: 768px) 160px, 200px"}
          className="object-cover"
          unoptimized
        />

        {episodeInfo && (
          <div className="absolute left-2 top-2 rounded bg-black/75 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white backdrop-blur-sm">
            {episodeInfo.shortLabel}
          </div>
        )}
        
        {isHovered && (
          <div className="absolute inset-0 bg-gradient-to-t from-card via-transparent to-transparent" />
        )}
      </div>

      {/* Hover Card */}
      {isHovered && (
        <div className="absolute top-full left-0 right-0 bg-card rounded-b-md shadow-xl p-3 -mt-1 border border-border border-t-0">
          <div className="flex items-center gap-2 mb-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/watch/${media.id}`);
              }}
              className="w-8 h-8 rounded-full bg-foreground flex items-center justify-center hover:bg-foreground/90 transition-colors"
              aria-label="Play"
            >
              <Play className="w-4 h-4 text-background fill-current" />
            </button>
            
            <button
              onClick={(e) => e.stopPropagation()}
              className="w-8 h-8 rounded-full border border-muted-foreground/50 flex items-center justify-center hover:border-foreground transition-colors"
              aria-label="Add to My List"
            >
              <Plus className="w-4 h-4 text-foreground" />
            </button>
            
            <button
              onClick={(e) => e.stopPropagation()}
              className="w-8 h-8 rounded-full border border-muted-foreground/50 flex items-center justify-center hover:border-foreground transition-colors"
              aria-label="Like"
            >
              <ThumbsUp className="w-4 h-4 text-foreground" />
            </button>
            
            <button
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/browse/${media.id}`);
              }}
              className="w-8 h-8 rounded-full border border-muted-foreground/50 flex items-center justify-center hover:border-foreground transition-colors ml-auto"
              aria-label="More Info"
            >
              <ChevronDown className="w-4 h-4 text-foreground" />
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs mb-1">
            <span className="text-green-500 font-medium">98% Match</span>
            {media.rating && (
              <span className="px-1 border border-muted-foreground/50 text-muted-foreground">
                {media.rating}
              </span>
            )}
            {media.type === "series" ? (
              <span className="text-muted-foreground">
                {episodeInfo ? episodeInfo.longLabel : "Series"}
              </span>
            ) : media.duration_minutes ? (
              <span className="text-muted-foreground">
                {Math.floor(media.duration_minutes / 60)}h {media.duration_minutes % 60}m
              </span>
            ) : null}
          </div>

          <h3 className="text-sm font-medium text-foreground truncate">
            {media.title}
          </h3>
        </div>
      )}
    </div>
  );
}
