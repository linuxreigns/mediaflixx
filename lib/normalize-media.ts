import type { Media } from "./types";

type RawMedia = Partial<Media> & {
  media_type?: "movie" | "series" | "documentary" | "anime" | null;
  runtime_minutes?: number | null;
  maturity_rating?: string | null;
};

export function normalizeMedia(raw: RawMedia): Media {
  const normalizedType = raw.type ?? raw.media_type ?? "movie";
  const normalizedDuration = raw.duration_minutes ?? raw.runtime_minutes ?? null;
  const normalizedRating =
    raw.rating ?? raw.maturity_rating ?? null;

  return {
    id: raw.id ?? "",
    title: raw.title ?? "",
    description: raw.description ?? null,
    type: normalizedType,
    poster_url: raw.poster_url ?? null,
    backdrop_url: raw.backdrop_url ?? null,
    trailer_url: raw.trailer_url ?? null,
    video_url: raw.video_url ?? null,
    release_year: raw.release_year ?? null,
    rating: normalizedRating ? String(normalizedRating) : null,
    duration_minutes: normalizedDuration,
    created_at: raw.created_at ?? new Date().toISOString(),
    is_local: raw.is_local ?? false,
    library_path: raw.library_path ?? null,
    category_name: raw.category_name ?? null,
    subtitle_tracks: raw.subtitle_tracks ?? [],
    audio_tracks: raw.audio_tracks ?? [],
    playback_mode: raw.playback_mode ?? "direct",
  };
}
