"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Episode } from "@/lib/types";

interface EpisodeListProps {
  episodes: Episode[];
  mediaId: string;
}

export function EpisodeList({ episodes, mediaId }: EpisodeListProps) {
  const router = useRouter();
  const seasons = [...new Set(episodes.map((e) => e.season_number))].sort((a, b) => a - b);
  const [selectedSeason, setSelectedSeason] = useState(seasons[0] || 1);

  const seasonEpisodes = episodes
    .filter((e) => e.season_number === selectedSeason)
    .sort((a, b) => a.episode_number - b.episode_number);

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl md:text-2xl font-semibold text-foreground">Episodes</h2>
        
        {seasons.length > 1 && (
          <Select
            value={selectedSeason.toString()}
            onValueChange={(value) => setSelectedSeason(parseInt(value))}
          >
            <SelectTrigger className="w-40 bg-secondary border-border">
              <SelectValue placeholder="Select season" />
            </SelectTrigger>
            <SelectContent className="bg-card border-border">
              {seasons.map((season) => (
                <SelectItem key={season} value={season.toString()}>
                  Season {season}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <div className="space-y-4">
        {seasonEpisodes.map((episode) => (
          <div
            key={episode.id}
            className="flex gap-4 p-4 bg-card/50 hover:bg-card rounded-md cursor-pointer transition-colors group"
            onClick={() => router.push(`/watch/${mediaId}?episode=${episode.id}`)}
          >
            <div className="relative flex-shrink-0 w-32 md:w-40 aspect-video rounded overflow-hidden">
              <Image
                src={episode.thumbnail_url || "/placeholder.svg"}
                alt={episode.title}
                fill
                sizes="(max-width: 768px) 128px, 160px"
                className="object-cover"
                unoptimized
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                <Play className="w-10 h-10 text-foreground fill-current" />
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2 mb-1">
                <h3 className="font-medium text-foreground">
                  {episode.episode_number}. {episode.title}
                </h3>
                {episode.duration_minutes && (
                  <span className="text-sm text-muted-foreground flex-shrink-0">
                    {episode.duration_minutes}m
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground line-clamp-2">
                {episode.description || "No description available."}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
