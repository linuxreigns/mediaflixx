"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { MediaCard } from "./media-card";
import type { Media } from "@/lib/types";

interface MediaRowProps {
  title: string;
  media: Media[];
  size?: "default" | "large";
}

export function MediaRow({ title, media, size = "default" }: MediaRowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(true);

  const handleScroll = () => {
    if (!scrollRef.current) return;
    
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setShowLeftArrow(scrollLeft > 0);
    setShowRightArrow(scrollLeft < scrollWidth - clientWidth - 10);
  };

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    
    const scrollAmount = scrollRef.current.clientWidth * 0.8;
    scrollRef.current.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });
  };

  if (media.length === 0) return null;

  return (
    <section className="relative group py-4">
      <h2 className="text-lg md:text-xl font-semibold text-foreground mb-3 px-4 md:px-12">
        {title}
      </h2>

      <div className="relative">
        {/* Left Arrow */}
        <button
          onClick={() => scroll("left")}
          className={cn(
            "absolute left-0 top-0 bottom-0 z-10 w-12 md:w-16 flex items-center justify-center",
            "bg-gradient-to-r from-background to-transparent",
            "opacity-0 group-hover:opacity-100 transition-opacity",
            !showLeftArrow && "!opacity-0 pointer-events-none"
          )}
          aria-label="Scroll left"
        >
          <ChevronLeft className="w-8 h-8 text-foreground" />
        </button>

        {/* Scrollable Container */}
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex gap-2 md:gap-3 overflow-x-auto scrollbar-hide px-4 md:px-12 pb-16"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {media.map((item) => (
            <MediaCard key={item.id} media={item} size={size} />
          ))}
        </div>

        {/* Right Arrow */}
        <button
          onClick={() => scroll("right")}
          className={cn(
            "absolute right-0 top-0 bottom-0 z-10 w-12 md:w-16 flex items-center justify-center",
            "bg-gradient-to-l from-background to-transparent",
            "opacity-0 group-hover:opacity-100 transition-opacity",
            !showRightArrow && "!opacity-0 pointer-events-none"
          )}
          aria-label="Scroll right"
        >
          <ChevronRight className="w-8 h-8 text-foreground" />
        </button>
      </div>
    </section>
  );
}
