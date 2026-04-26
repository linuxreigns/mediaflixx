"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Play, Plus, ThumbsUp, Check, X } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { MediaRow } from "@/components/media-row";
import { EpisodeList } from "@/components/episode-list";
import { SupabaseSetupNotice } from "@/components/supabase-setup-notice";
import { Button } from "@/components/ui/button";
import { fetchLocalLibrary, fetchLocalMedia } from "@/lib/local-library-client";
import { useProfile } from "@/lib/profile-context";
import { normalizeMedia } from "@/lib/normalize-media";
import { normalizeEpisode } from "@/lib/normalize-episode";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";
import { getMediaEpisodeInfo } from "@/lib/utils";
import type { Media, Episode, Category } from "@/lib/types";

function unwrapRelation<T>(value: T | T[] | null | undefined): T[] {
  if (Array.isArray(value)) {
    return value;
  }

  return value ? [value] : [];
}

export default function MediaDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { currentProfile } = useProfile();
  const [media, setMedia] = useState<Media | null>(null);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [similarMedia, setSimilarMedia] = useState<Media[]>([]);
  const [isInList, setIsInList] = useState(false);
  const [userRating, setUserRating] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const supabaseStatus = useMemo(() => getSupabaseConfigStatus(), []);
  const supabase = useMemo(
    () => (supabaseStatus.isConfigured ? createClient() : null),
    [supabaseStatus],
  );

  const mediaId = params.id as string;

  useEffect(() => {
    if (!supabase) {
      return;
    }

    const client = supabase;

    if (!currentProfile) {
      router.push("/profiles");
      return;
    }

    async function loadMedia() {
      const localMedia = await fetchLocalMedia(mediaId);
      if (localMedia) {
        const normalizedLocalMedia = normalizeMedia(localMedia as Partial<Media>);
        setMedia(normalizedLocalMedia);
        setEpisodes([]);
        setCategories([
          {
            id: `local-${normalizedLocalMedia.category_name ?? "biblioteca-local"}`,
            name: normalizedLocalMedia.category_name ?? "Biblioteca local",
            slug: (normalizedLocalMedia.category_name ?? "biblioteca-local")
              .toLowerCase()
              .replace(/\s+/g, "-"),
          },
        ]);

        const library = await fetchLocalLibrary();
        const similar = library.media
          .map((item) => normalizeMedia(item as Partial<Media>))
          .filter(
            (item) =>
              item.id !== normalizedLocalMedia.id &&
              item.category_name === normalizedLocalMedia.category_name,
          )
          .slice(0, 15);
        setSimilarMedia(similar);
        setIsInList(false);
        setUserRating(null);
        setLoading(false);
        return;
      }

      // Load media details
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

      // Load episodes if series
      if (normalizedMedia.type === "series") {
        const { data: episodesData } = await client
          .from("episodes")
          .select("*")
          .eq("media_id", mediaId)
          .order("season_number")
          .order("episode_number");

        setEpisodes((episodesData || []).map((item: Partial<Episode>) => normalizeEpisode(item)));
      }

      // Load categories
      const { data: mediaCats } = await client
        .from("media_categories")
        .select("category:categories(*)")
        .eq("media_id", mediaId);
      
      const cats = (mediaCats || [])
        .flatMap((mc: { category?: Category | Category[] | null }) =>
          unwrapRelation(mc.category),
        );
      setCategories(cats);

      // Check if in watchlist
      if (currentProfile) {
        const { data: watchlistItem } = await client
          .from("watchlist")
          .select("id")
          .eq("profile_id", currentProfile.id)
          .eq("media_id", normalizedMedia.id)
          .maybeSingle();
        
        setIsInList(!!watchlistItem);

        // Get user rating
        const { data: ratingData } = await client
          .from("user_ratings")
          .select("rating")
          .eq("profile_id", currentProfile.id)
          .eq("media_id", normalizedMedia.id)
          .maybeSingle();
        
        setUserRating(ratingData?.rating || null);
      }

      // Load similar media (same categories)
      if (cats.length > 0) {
        const { data: similarCats } = await client
          .from("media_categories")
          .select("media(*)")
          .in("category_id", cats.map((c: Category) => c.id))
          .neq("media_id", normalizedMedia.id)
          .limit(15);
        
        const uniqueMedia = new Map<string, Media>();
        (similarCats || []).forEach((sc: { media?: Media | Media[] | null }) => {
          const mediaItem = unwrapRelation(sc.media)[0];
          if (mediaItem) {
            const normalized = normalizeMedia(mediaItem as Partial<Media>);
            uniqueMedia.set(normalized.id, normalized);
          }
        });
        setSimilarMedia(Array.from(uniqueMedia.values()));
      }

      setLoading(false);
    }

    loadMedia();
  }, [mediaId, currentProfile, router, supabase]);

  if (!supabase) {
    return <SupabaseSetupNotice status={supabaseStatus} />;
  }

  const toggleWatchlist = async () => {
    if (!supabase || !currentProfile || !media || media.is_local) return;

    if (isInList) {
      await supabase
        .from("watchlist")
        .delete()
        .eq("profile_id", currentProfile.id)
        .eq("media_id", media.id);
      setIsInList(false);
    } else {
      await supabase
        .from("watchlist")
        .insert({ profile_id: currentProfile.id, media_id: media.id });
      setIsInList(true);
    }
  };

  const handleRating = async (rating: number) => {
    if (!supabase || !currentProfile || !media || media.is_local) return;

    if (userRating === rating) {
      await supabase
        .from("user_ratings")
        .delete()
        .eq("profile_id", currentProfile.id)
        .eq("media_id", media.id);
      setUserRating(null);
    } else {
      await supabase
        .from("user_ratings")
        .upsert({
          profile_id: currentProfile.id,
          media_id: media.id,
          rating,
        });
      setUserRating(rating);
    }
  };

  if (loading || !media) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-2xl text-muted-foreground">Loading...</div>
      </div>
    );
  }

  const episodeInfo = getMediaEpisodeInfo(media);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero Section */}
      <div className="relative w-full h-[60vh] min-h-[400px]">
        <div className="absolute inset-0">
          <Image
            src={media.backdrop_url || media.poster_url || "/placeholder.svg"}
            alt={media.title}
            fill
            sizes="100vw"
            className="object-cover"
            unoptimized
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/40 to-transparent" />
        </div>

        {/* Close button */}
        <button
          onClick={() => router.back()}
          className="absolute top-20 right-4 md:right-12 z-10 p-2 rounded-full bg-background/50 hover:bg-background/80 transition-colors"
          aria-label="Close"
        >
          <X className="w-6 h-6 text-foreground" />
        </button>
      </div>

      {/* Content */}
      <div className="relative z-10 -mt-48 px-4 md:px-12 pb-12">
        <div className="max-w-4xl">
          <h1 className="text-4xl md:text-6xl font-bold text-foreground mb-4 text-balance">
            {media.title}
          </h1>

          <div className="flex flex-wrap items-center gap-3 text-sm mb-4">
            <span className="text-green-500 font-semibold">98% Match</span>
            {media.release_year && (
              <span className="text-muted-foreground">{media.release_year}</span>
            )}
            {media.rating && (
              <span className="px-2 py-0.5 border border-muted-foreground/50 text-muted-foreground rounded text-xs">
                {media.rating}
              </span>
            )}
            {media.type === "series" ? (
              <span className="text-muted-foreground">
                {episodeInfo
                  ? episodeInfo.longLabel
                  : episodes.length > 0
                    ? `${Math.max(...episodes.map((e) => e.season_number))} Seasons`
                    : "Series"}
              </span>
            ) : media.duration_minutes ? (
              <span className="text-muted-foreground">
                {Math.floor(media.duration_minutes / 60)}h {media.duration_minutes % 60}m
              </span>
            ) : null}
            <span className="px-2 py-0.5 border border-muted-foreground/50 text-muted-foreground rounded text-xs">
              HD
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 mb-6">
            <Button
              onClick={() => router.push(`/watch/${media.id}`)}
              className="bg-foreground text-background hover:bg-foreground/90 gap-2"
              size="lg"
            >
              <Play className="w-5 h-5 fill-current" />
              Play
            </Button>

            {!media.is_local && (
              <>
                <button
                  onClick={toggleWatchlist}
                  className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-colors ${
                    isInList
                      ? "border-foreground bg-foreground/10"
                      : "border-muted-foreground/50 hover:border-foreground"
                  }`}
                  aria-label={isInList ? "Remove from My List" : "Add to My List"}
                >
                  {isInList ? (
                    <Check className="w-5 h-5 text-foreground" />
                  ) : (
                    <Plus className="w-5 h-5 text-foreground" />
                  )}
                </button>

                <button
                  onClick={() => handleRating(1)}
                  className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-colors ${
                    userRating === 1
                      ? "border-foreground bg-foreground/10"
                      : "border-muted-foreground/50 hover:border-foreground"
                  }`}
                  aria-label="Like"
                >
                  <ThumbsUp className="w-5 h-5 text-foreground" />
                </button>
              </>
            )}
          </div>

          <p className="text-foreground/90 text-base md:text-lg mb-6 leading-relaxed max-w-3xl">
            {media.description}
          </p>

          {categories.length > 0 && (
            <div className="text-sm text-muted-foreground mb-6">
              <span className="text-foreground/70">Genres: </span>
              {categories.map((cat, i) => (
                <span key={cat.id}>
                  {cat.name}
                  {i < categories.length - 1 && ", "}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Episodes for series */}
        {media.type === "series" && episodes.length > 0 && (
          <EpisodeList episodes={episodes} mediaId={media.id} />
        )}

        {/* Similar content */}
        {similarMedia.length > 0 && (
          <div className="-mx-4 md:-mx-12 mt-8">
            <MediaRow title="More Like This" media={similarMedia} />
          </div>
        )}
      </div>
    </div>
  );
}
