import type { Episode } from "./types";

type RawEpisode = Partial<Episode> & {
  runtime_minutes?: number | null;
};

export function normalizeEpisode(raw: RawEpisode): Episode {
  return {
    id: raw.id ?? "",
    media_id: raw.media_id ?? "",
    season_number: raw.season_number ?? 1,
    episode_number: raw.episode_number ?? 1,
    title: raw.title ?? "",
    description: raw.description ?? null,
    thumbnail_url: raw.thumbnail_url ?? null,
    video_url: raw.video_url ?? null,
    duration_minutes: raw.duration_minutes ?? raw.runtime_minutes ?? null,
  };
}
