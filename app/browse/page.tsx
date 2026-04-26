"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { HeroBanner } from "@/components/hero-banner";
import { MediaRow } from "@/components/media-row";
import { SupabaseSetupNotice } from "@/components/supabase-setup-notice";
import { useProfile } from "@/lib/profile-context";
import { fetchLocalLibrary } from "@/lib/local-library-client";
import { normalizeMedia } from "@/lib/normalize-media";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";
import { compareMediaDisplayOrder } from "@/lib/utils";
import type { Media, Category, WatchHistory, Watchlist } from "@/lib/types";

interface MediaByCategory {
  category: Category;
  media: Media[];
}

function isMovieLike(media: Media) {
  return media.type === "movie" || media.type === "documentary" || media.type === "anime";
}

function sortMediaForDisplay(items: Media[]) {
  return [...items].sort(compareMediaDisplayOrder);
}

function unwrapRelation<T>(value: T | T[] | null | undefined): T[] {
  if (Array.isArray(value)) {
    return value;
  }

  return value ? [value] : [];
}

function BrowsePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { currentProfile, setProfiles } = useProfile();
  const [featuredMedia, setFeaturedMedia] = useState<Media[]>([]);
  const [continueWatching, setContinueWatching] = useState<Media[]>([]);
  const [myList, setMyList] = useState<Media[]>([]);
  const [trendingNow, setTrendingNow] = useState<Media[]>([]);
  const [localSeries, setLocalSeries] = useState<Media[]>([]);
  const [localMovies, setLocalMovies] = useState<Media[]>([]);
  const [mediaByCategory, setMediaByCategory] = useState<MediaByCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const supabaseStatus = useMemo(() => getSupabaseConfigStatus(), []);
  const supabase = useMemo(
    () => (supabaseStatus.isConfigured ? createClient() : null),
    [supabaseStatus],
  );
  const searchQuery = searchParams.get("q")?.trim().toLowerCase() ?? "";

  useEffect(() => {
    if (!supabase) {
      return;
    }

    const client = supabase;

    if (!currentProfile) {
      router.push("/profiles");
      return;
    }

    async function loadData() {
      const localLibrary = await fetchLocalLibrary();
      const localMedia = localLibrary.media.map((item) =>
        normalizeMedia(item as Partial<Media>),
      );
      const featuredLocal = localMedia.slice(0, 5);

      // Load profiles for navbar
      const { data: { user } } = await client.auth.getUser();
      const userId = user?.id;

      if (userId) {
        const { data: profilesData } = await client
          .from("profiles")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: true });
        
        if (profilesData) {
          setProfiles(profilesData);
        }
      }

      setFeaturedMedia(featuredLocal.length > 0 ? featuredLocal : localMedia.slice(0, 5));

      // Load continue watching
      if (currentProfile) {
        const { data: watchHistory } = await client
          .from("watch_history")
          .select("*, media(*)")
          .eq("profile_id", currentProfile.id)
          .eq("completed", false)
          .order("watched_at", { ascending: false })
          .limit(10);
        
        const continueMedia = new Map<string, Media>();
        (watchHistory || []).forEach(
          (wh: WatchHistory & { media?: Media | Media[] | null }) => {
            const mediaItem = unwrapRelation(wh.media)[0];
            const normalized = mediaItem
              ? normalizeMedia(mediaItem as Partial<Media>)
              : null;

            if (normalized && !continueMedia.has(normalized.id)) {
              continueMedia.set(normalized.id, normalized);
            }
          },
        );
        setContinueWatching(Array.from(continueMedia.values()));

        // Load my list
        const { data: watchlistData } = await client
          .from("watchlist")
          .select("*, media(*)")
          .eq("profile_id", currentProfile.id)
          .order("added_at", { ascending: false });
        
        const listMedia = (watchlistData || [])
          .flatMap((wl: Watchlist & { media?: Media | Media[] | null }) =>
            unwrapRelation(wl.media),
          )
          .map((item: Media | null) => (item ? normalizeMedia(item as Partial<Media>) : null))
          .filter(Boolean);
        setMyList(listMedia as Media[]);
      }

      setTrendingNow(localMedia.slice(0, 15));

      setLocalSeries(sortMediaForDisplay(localMedia.filter((item) => item.type === "series")).slice(0, 20));
      setLocalMovies(sortMediaForDisplay(localMedia.filter((item) => isMovieLike(item))).slice(0, 20));

      const groupedLocalMedia = new Map<string, Media[]>();
      for (const item of localMedia) {
        const categoryName = item.category_name || "Biblioteca local";
        const typeLabel = item.type === "series" ? "Series" : "Peliculas";
        const groupKey = `${typeLabel}::${categoryName}`;
        const bucket = groupedLocalMedia.get(groupKey) || [];
        bucket.push(item);
        groupedLocalMedia.set(groupKey, bucket);
      }

      const categoryMedia: MediaByCategory[] = Array.from(groupedLocalMedia.entries()).map(
        ([key, media]) => {
          const [typeLabel, name] = key.split("::");
          return {
          category: {
            id: `local-${typeLabel.toLowerCase()}-${name.toLowerCase().replace(/\s+/g, "-")}`,
            name: `${typeLabel} · ${name}`,
            slug: `${typeLabel}-${name}`.toLowerCase().replace(/\s+/g, "-"),
          },
          media: sortMediaForDisplay(media).slice(0, 20),
          };
        },
      );

      setMediaByCategory(categoryMedia);

      setLoading(false);
    }

    loadData();
  }, [currentProfile, router, setProfiles, supabase]);

  const mediaMatchesSearch = useMemo(() => {
    return (item: Media) => {
      if (!searchQuery) return true;

      const haystack = [
        item.title,
        item.description,
        item.type,
        item.rating,
        item.release_year?.toString(),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(searchQuery);
    };
  }, [searchQuery]);

  const searchResults = useMemo(() => {
    const uniqueMedia = new Map<string, Media>();

    [
      ...featuredMedia,
      ...continueWatching,
      ...myList,
      ...trendingNow,
      ...localSeries,
      ...localMovies,
      ...mediaByCategory.flatMap((entry) => entry.media),
    ]
      .filter(mediaMatchesSearch)
      .forEach((item) => {
        uniqueMedia.set(item.id, item);
      });

    return Array.from(uniqueMedia.values());
  }, [
    continueWatching,
    featuredMedia,
    localMovies,
    localSeries,
    mediaByCategory,
    mediaMatchesSearch,
    myList,
    trendingNow,
  ]);

  const filteredContinueWatching = continueWatching.filter(mediaMatchesSearch);
  const filteredMyList = myList.filter(mediaMatchesSearch);
  const filteredTrendingNow = trendingNow.filter(mediaMatchesSearch);
  const filteredLocalSeries = localSeries.filter(mediaMatchesSearch);
  const filteredLocalMovies = localMovies.filter(mediaMatchesSearch);
  const filteredMediaByCategory = mediaByCategory
    .map(({ category, media }) => ({
      category,
      media: media.filter(mediaMatchesSearch),
    }))
    .filter(({ media }) => media.length > 0);

  if (!supabase) {
    return <SupabaseSetupNotice status={supabaseStatus} />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-2xl text-muted-foreground">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <main>
        {!searchQuery && <HeroBanner media={featuredMedia} />}
        
        <div className={searchQuery ? "relative z-10 pt-28 pb-10" : "-mt-32 relative z-10"}>
          {searchQuery ? (
            <>
              <div className="px-4 md:px-12 mb-4">
                <h1 className="text-2xl md:text-3xl font-semibold text-foreground">
                  Results for &quot;{searchParams.get("q")}&quot;
                </h1>
              </div>
              {searchResults.length > 0 ? (
                <MediaRow title="Search Results" media={searchResults} size="large" />
              ) : (
                <div className="px-4 md:px-12 text-muted-foreground">
                  No media matched that search.
                </div>
              )}
            </>
          ) : (
            <>
              {filteredContinueWatching.length > 0 && (
                <MediaRow title="Continue Watching" media={filteredContinueWatching} size="large" />
              )}
              
              {filteredMyList.length > 0 && (
                <MediaRow title="My List" media={filteredMyList} />
              )}
              
              <MediaRow title="Trending Now" media={filteredTrendingNow} />

              {filteredLocalSeries.length > 0 && (
                <MediaRow title="Series Locales" media={filteredLocalSeries} />
              )}

              {filteredLocalMovies.length > 0 && (
                <MediaRow title="Peliculas Locales" media={filteredLocalMovies} />
              )}
              
              {filteredMediaByCategory.map(({ category, media }) => (
                <MediaRow key={category.id} title={category.name} media={media} />
              ))}
            </>
          )}
        </div>
      </main>
    </div>
  );
}

export default function BrowsePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background">
          <div className="animate-pulse text-2xl text-muted-foreground">Loading...</div>
        </div>
      }
    >
      <BrowsePageContent />
    </Suspense>
  );
}
