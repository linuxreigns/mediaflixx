import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Media } from "@/lib/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getEpisodeMarker(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  const match =
    value.match(/\bS(\d{1,2})E(\d{1,2})\b/i) ??
    value.match(/\b(\d{1,2})x(\d{1,2})\b/i);

  if (!match) {
    return null;
  }

  const seasonNumber = Number.parseInt(match[1] || "", 10);
  const episodeNumber = Number.parseInt(match[2] || "", 10);
  if (Number.isNaN(seasonNumber) || Number.isNaN(episodeNumber)) {
    return null;
  }

  return {
    seasonNumber,
    episodeNumber,
    shortLabel: `S${String(seasonNumber).padStart(2, "0")}E${String(episodeNumber).padStart(2, "0")}`,
    longLabel: `T${seasonNumber} · Episodio ${episodeNumber}`,
  };
}

export function getMediaEpisodeInfo(media: Pick<Media, "type" | "title" | "library_path">) {
  if (media.type !== "series") {
    return null;
  }

  return getEpisodeMarker(media.title) ?? getEpisodeMarker(media.library_path);
}

export function compareMediaDisplayOrder(left: Media, right: Media) {
  const leftEpisode = getMediaEpisodeInfo(left);
  const rightEpisode = getMediaEpisodeInfo(right);

  if (leftEpisode && rightEpisode) {
    if (leftEpisode.seasonNumber !== rightEpisode.seasonNumber) {
      return leftEpisode.seasonNumber - rightEpisode.seasonNumber;
    }

    if (leftEpisode.episodeNumber !== rightEpisode.episodeNumber) {
      return leftEpisode.episodeNumber - rightEpisode.episodeNumber;
    }
  }

  return left.title.localeCompare(right.title, undefined, { numeric: true, sensitivity: "base" });
}
