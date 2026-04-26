export interface Profile {
  id: string;
  user_id: string;
  name: string;
  avatar_url: string | null;
  is_kids: boolean;
  created_at: string;
}

export interface Media {
  id: string;
  title: string;
  description: string | null;
  type: 'movie' | 'series' | 'documentary' | 'anime';
  poster_url: string | null;
  backdrop_url: string | null;
  trailer_url: string | null;
  video_url: string | null;
  release_year: number | null;
  rating: string | null;
  duration_minutes: number | null;
  created_at: string;
  is_local?: boolean;
  library_path?: string | null;
  category_name?: string | null;
  subtitle_tracks?: SubtitleTrack[];
  audio_tracks?: AudioTrack[];
  playback_mode?: "direct" | "transcode";
}

export interface SubtitleTrack {
  id: string;
  label: string;
  language: string;
  url: string;
  format: "srt" | "vtt";
}

export interface AudioTrack {
  id: string;
  label: string;
  language: string;
  stream_index: number;
  is_default: boolean;
}

export interface Episode {
  id: string;
  media_id: string;
  season_number: number;
  episode_number: number;
  title: string;
  description: string | null;
  thumbnail_url: string | null;
  video_url: string | null;
  duration_minutes: number | null;
}

export interface WatchHistory {
  id: string;
  profile_id: string;
  media_id: string;
  episode_id: string | null;
  progress_seconds: number;
  completed: boolean;
  watched_at: string;
  media?: Media;
  episode?: Episode;
}

export interface Watchlist {
  id: string;
  profile_id: string;
  media_id: string;
  added_at: string;
  media?: Media;
}

export interface UserRating {
  id: string;
  profile_id: string;
  media_id: string;
  rating: number;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface MediaCategory {
  media_id: string;
  category_id: string;
  media?: Media;
  category?: Category;
}

export interface MediaWithCategories extends Media {
  categories: Category[];
}
