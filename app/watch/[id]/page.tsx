"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { VideoPlayer } from "@/components/video-player";
import { SupabaseSetupNotice } from "@/components/supabase-setup-notice";
import { fetchLocalMedia } from "@/lib/local-library-client";
import { useProfile } from "@/lib/profile-context";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";
import type { Media, Episode, Profile } from "@/lib/types";
import { normalizeMedia } from "@/lib/normalize-media";
import { normalizeEpisode } from "@/lib/normalize-episode";
import { Suspense } from "react";
import Loading from "./loading";

// Sample video for demo purposes
const SAMPLE_VIDEO = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4";
const LOCAL_PROGRESS_PREFIX = "mediaflix_local_progress:";

export default function WatchPage() {
  return (
    <Suspense fallback={<Loading />}>
      <WatchPageContent />
    </Suspense>
  );
}

function WatchPageContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { currentProfile, setCurrentProfile } = useProfile();
  const [media, setMedia] = useState<Media | null>(null);
  const [episode, setEpisode] = useState<Episode | null>(null);
  const [initialProgress, setInitialProgress] = useState(0);
  const [loading, setLoading] = useState(true);
  const [lastSavedSecond, setLastSavedSecond] = useState<number | null>(null);
  const supabaseStatus = useMemo(() => getSupabaseConfigStatus(), []);
  const supabase = useMemo(
    () => (supabaseStatus.isConfigured ? createClient() : null),
    [supabaseStatus],
  );

  const mediaId = params.id as string;
  const episodeId = searchParams.get("episode");
  const devMode = searchParams.get("dev") === "true" && process.env.NODE_ENV === "development";
  const nativeControls = searchParams.get("native") === "true";

  // Restore profile from localStorage if the context is empty (avoids bounce back to /profiles)
  const storedProfile = useMemo(() => {
    if (typeof window === "undefined") return null;
    const stored = window.localStorage.getItem("mediaflix_profile");
    if (!stored) return null;
    try {
      return JSON.parse(stored) as Profile;
    } catch {
      window.localStorage.removeItem("mediaflix_profile");
      return null;
    }
  }, []);

  useEffect(() => {
    if (!currentProfile && storedProfile) {
      setCurrentProfile(storedProfile);
    }
  }, [currentProfile, setCurrentProfile, storedProfile]);

  useEffect(() => {
    if (!supabase) {
      return;
    }

    const client = supabase;

    if (!currentProfile && !devMode) {
      router.push("/profiles");
      return;
    }

    async function loadContent() {
      const localMedia = await fetchLocalMedia(mediaId);
      if (localMedia) {
        const normalizedLocalMedia = normalizeMedia(localMedia as Partial<Media>);
        setMedia(normalizedLocalMedia);

        const storedProgress = window.localStorage.getItem(
          `${LOCAL_PROGRESS_PREFIX}${normalizedLocalMedia.id}`,
        );
        if (storedProgress) {
          const parsed = Number.parseInt(storedProgress, 10);
          if (!Number.isNaN(parsed)) {
            setInitialProgress(parsed);
          }
        }

        setLoading(false);
        return;
      }

      // Load media
      const { data: mediaData } = await client
        .from("media")
        .select("*")
        .eq("id", mediaId)
        .maybeSingle();

      if (!mediaData) {
        router.push("/browse");
        return;
      }

      const normalizedMedia = normalizeMedia(mediaData as Partial<Media>);
      setMedia(normalizedMedia);

      // Load episode if specified
      if (episodeId) {
        const { data: episodeData } = await client
          .from("episodes")
          .select("*")
          .eq("id", episodeId)
          .maybeSingle();

        setEpisode(episodeData ? normalizeEpisode(episodeData as Partial<Episode>) : null);
      }

      // Load watch progress
      if (currentProfile) {
        const { data: historyData } = await client
          .from("watch_history")
          .select("progress_seconds")
          .eq("profile_id", currentProfile.id)
          .eq("media_id", mediaId)
          .order("watched_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (episodeId) {
          const { data: episodeHistory } = await client
            .from("watch_history")
            .select("progress_seconds")
            .eq("profile_id", currentProfile.id)
            .eq("media_id", mediaId)
            .eq("episode_id", episodeId)
            .maybeSingle();

          if (episodeHistory) {
            setInitialProgress(episodeHistory.progress_seconds);
          }
        } else if (historyData) {
          const { data: movieHistory } = await client
            .from("watch_history")
            .select("progress_seconds")
            .eq("profile_id", currentProfile.id)
            .eq("media_id", mediaId)
            .is("episode_id", null)
            .order("watched_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          if (movieHistory) {
            setInitialProgress(movieHistory.progress_seconds);
          } else if (historyData) {
            setInitialProgress(historyData.progress_seconds);
          }
        }
      }

      setLoading(false);
    }

    loadContent();
  }, [mediaId, episodeId, currentProfile, router, supabase, devMode]);

  const handleProgress = useCallback(async (progress: number) => {
    if (!media) return;

    const roundedProgress = Math.floor(progress);
    if (roundedProgress === lastSavedSecond || roundedProgress % 10 !== 0) {
      return;
    }

    setLastSavedSecond(roundedProgress);

    if (media.is_local) {
      window.localStorage.setItem(
        `${LOCAL_PROGRESS_PREFIX}${media.id}`,
        String(roundedProgress),
      );
      return;
    }

    if (!supabase || !currentProfile) return;

    const duration = episode?.duration_minutes || media.duration_minutes || 120;
    const completed = progress >= duration * 60 * 0.9;
    const payload = {
      profile_id: currentProfile.id,
      media_id: media.id,
      episode_id: episodeId || null,
      progress_seconds: roundedProgress,
      completed,
      watched_at: new Date().toISOString(),
    };

    if (episodeId) {
      await supabase.from("watch_history").upsert(payload, {
        onConflict: "profile_id,media_id,episode_id",
      });
      return;
    }

    const { data: existingMovieHistory } = await supabase
      .from("watch_history")
      .select("id")
      .eq("profile_id", currentProfile.id)
      .eq("media_id", media.id)
      .is("episode_id", null)
      .order("watched_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingMovieHistory) {
      await supabase
        .from("watch_history")
        .update({
          progress_seconds: payload.progress_seconds,
          completed: payload.completed,
          watched_at: payload.watched_at,
        })
        .eq("id", existingMovieHistory.id);
    } else {
      await supabase.from("watch_history").insert(payload);
    }
  }, [currentProfile, episode, episodeId, lastSavedSecond, media, supabase]);

  if (!supabase) {
    return <SupabaseSetupNotice status={supabaseStatus} />;
  }

  if (loading || !media) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <div className="animate-pulse text-2xl text-white/50">Loading...</div>
      </div>
    );
  }

  const videoSrc = episode?.video_url || media.video_url || SAMPLE_VIDEO;
  const posterSrc = episode?.thumbnail_url || media.backdrop_url || media.poster_url;
  const title = episode 
    ? `${media.title} - S${episode.season_number}:E${episode.episode_number} "${episode.title}"`
    : media.title;

  return (
    <div className="fixed inset-0 bg-black">
      {/* Back button */}
      <button
        onClick={() => router.back()}
        className="absolute top-4 left-4 z-50 p-2 rounded-full bg-black/50 hover:bg-black/80 transition-colors"
        aria-label="Go back"
      >
        <ArrowLeft className="w-6 h-6 text-white" />
      </button>

      <VideoPlayer
        key={videoSrc}
        src={videoSrc}
        poster={posterSrc || undefined}
        title={title}
        subtitleTracks={media.subtitle_tracks ?? []}
        audioTracks={media.audio_tracks ?? []}
        playbackMode={media.playback_mode ?? "direct"}
        onProgress={handleProgress}
        initialProgress={initialProgress}
        useNativeControls={nativeControls}
      />
    </div>
  );
}
