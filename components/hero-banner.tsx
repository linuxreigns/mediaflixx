"use client";

import Image from "next/image";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Play, Info, VolumeX, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getMediaEpisodeInfo } from "@/lib/utils";
import type { Media } from "@/lib/types";

interface HeroBannerProps {
  media: Media[];
}

export function HeroBanner({ media }: HeroBannerProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const router = useRouter();

  const featured = media[currentIndex];
  const episodeInfo = featured ? getMediaEpisodeInfo(featured) : null;

  useEffect(() => {
    if (media.length <= 1) return;
    
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % media.length);
    }, 10000);

    return () => clearInterval(interval);
  }, [media.length]);

  if (!featured) return null;

  return (
    <div className="relative w-full h-[56vw] max-h-[80vh] min-h-[400px]">
      {/* Background Image */}
      <div className="absolute inset-0">
        <Image
          src={featured.backdrop_url || featured.poster_url || "/placeholder.svg"}
          alt={featured.title}
          fill
          sizes="100vw"
          className="object-cover"
          unoptimized
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/50 to-transparent" />
      </div>

      {/* Content */}
      <div className="absolute bottom-[20%] left-4 md:left-12 right-4 md:right-[40%] z-10">
        <h1 className="text-3xl md:text-5xl lg:text-6xl font-bold text-foreground mb-4 text-balance">
          {featured.title}
        </h1>
        
        <div className="flex items-center gap-3 text-sm text-muted-foreground mb-4">
          {featured.release_year && <span>{featured.release_year}</span>}
          {featured.rating && (
            <span className="px-2 py-0.5 border border-muted-foreground/50 rounded text-xs">
              {featured.rating}
            </span>
          )}
          {episodeInfo && (
            <span className="px-2 py-0.5 border border-muted-foreground/50 rounded text-xs text-foreground/90">
              {episodeInfo.longLabel}
            </span>
          )}
          {featured.duration_minutes && (
            <span>{Math.floor(featured.duration_minutes / 60)}h {featured.duration_minutes % 60}m</span>
          )}
        </div>

        <p className="text-sm md:text-base text-foreground/90 line-clamp-3 mb-6 max-w-2xl">
          {featured.description}
        </p>

        <div className="flex items-center gap-3">
          <Button
            onClick={() => router.push(`/watch/${featured.id}`)}
            className="bg-foreground text-background hover:bg-foreground/90 gap-2"
            size="lg"
          >
            <Play className="w-5 h-5 fill-current" />
            Play
          </Button>
          
          <Button
            onClick={() => router.push(`/browse/${featured.id}`)}
            variant="secondary"
            className="bg-secondary/80 hover:bg-secondary gap-2"
            size="lg"
          >
            <Info className="w-5 h-5" />
            More Info
          </Button>
        </div>
      </div>

      {/* Volume Control */}
      <button
        onClick={() => setIsMuted(!isMuted)}
        className="absolute bottom-[20%] right-12 z-10 p-2 rounded-full border border-foreground/50 hover:bg-foreground/10 transition-colors hidden md:block"
        aria-label={isMuted ? "Unmute" : "Mute"}
      >
        {isMuted ? (
          <VolumeX className="w-5 h-5 text-foreground" />
        ) : (
          <Volume2 className="w-5 h-5 text-foreground" />
        )}
      </button>

      {/* Indicators */}
      {media.length > 1 && (
        <div className="absolute bottom-8 right-12 z-10 hidden md:flex gap-2">
          {media.slice(0, 5).map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentIndex(index)}
              className={`w-3 h-1 rounded-full transition-colors ${
                index === currentIndex ? "bg-foreground" : "bg-foreground/30"
              }`}
              aria-label={`Go to slide ${index + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
