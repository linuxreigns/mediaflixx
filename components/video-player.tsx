"use client";

import Hls from "hls.js";
import { useState, useRef, useEffect, useCallback } from "react";
import {
  AlertCircle,
  AudioLines,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  Settings,
  SkipBack,
  SkipForward,
  Subtitles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Slider } from "@/components/ui/slider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { AudioTrack, SubtitleTrack } from "@/lib/types";

interface VideoPlayerProps {
  src: string;
  poster?: string;
  title: string;
  subtitleTracks?: SubtitleTrack[];
  audioTracks?: AudioTrack[];
  playbackMode?: "direct" | "transcode";
  onProgress?: (progress: number) => void;
  initialProgress?: number;
  useNativeControls?: boolean;
}

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const PLAYER_VOLUME_KEY = "mediaflix_player_volume_v3";
const PLAYER_MUTED_KEY = "mediaflix_player_muted_v3";
const PLAYER_RATE_KEY = "mediaflix_player_rate";
const SUBTITLE_TRACK_REVISION = "20260314-encoding-fix";
const DEFAULT_AUDIBLE_VOLUME = 1;
const HAVE_CURRENT_DATA = 2; // HTMLMediaElement.HAVE_CURRENT_DATA

function formatTime(time: number) {
  const safeTime = Number.isFinite(time) ? time : 0;
  const hours = Math.floor(safeTime / 3600);
  const minutes = Math.floor((safeTime % 3600) / 60);
  const seconds = Math.floor(safeTime % 60);

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  }

  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function isHlsSource(src: string) {
  return /\.m3u8($|\?)/i.test(src);
}

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
}

function applyTextTrackMode(track: TextTrack, mode: TextTrackMode) {
  track.mode = mode;
}

function getPreferredSubtitleId(subtitleTracks: SubtitleTrack[]) {
  const spanishTrack = subtitleTracks.find((track) => track.language === "es");
  if (spanishTrack) {
    return spanishTrack.id;
  }

  const englishTrack = subtitleTracks.find((track) => track.language === "en");
  if (englishTrack) {
    return englishTrack.id;
  }

  return "off";
}

function getPreferredAudioId(audioTracks: AudioTrack[]) {
  return audioTracks.find((track) => track.is_default)?.id || audioTracks[0]?.id || "auto";
}

function appendQueryParam(url: string, key: string, value: string) {
  return `${url}${url.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(value)}`;
}

export function VideoPlayer({
  src,
  poster,
  title,
  subtitleTracks = [],
  audioTracks = [],
  playbackMode = "direct",
  onProgress,
  initialProgress = 0,
  useNativeControls = true,
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(() => {
    if (typeof window === "undefined") {
      return 1;
    }

    const rawStoredVolume = window.localStorage.getItem(PLAYER_VOLUME_KEY);
    const rawStoredMuted = window.localStorage.getItem(PLAYER_MUTED_KEY);
    const storedVolume = rawStoredVolume === null ? Number.NaN : Number(rawStoredVolume);

    if (!Number.isFinite(storedVolume) || storedVolume < 0 || storedVolume > 1) {
      return 1;
    }

    // Migrate old sessions that persisted volume=0 without an explicit mute flag.
    if (storedVolume === 0 && rawStoredMuted === null) {
      return 1;
    }

    return storedVolume;
  });
  const [isMuted, setIsMuted] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }

    const rawStoredMuted = window.localStorage.getItem(PLAYER_MUTED_KEY);
    if (rawStoredMuted === "true") {
      return true;
    }

    if (rawStoredMuted === "false") {
      return false;
    }

    return false;
  });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPiP, setIsPiP] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [nativeControlsForced, setNativeControlsForced] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [playbackRate, setPlaybackRate] = useState(() => {
    if (typeof window === "undefined") {
      return 1;
    }

    const stored = Number(window.localStorage.getItem(PLAYER_RATE_KEY));
    return PLAYBACK_RATES.includes(stored) ? stored : 1;
  });
  const [selectedSubtitle, setSelectedSubtitle] = useState("auto");
  const [selectedAudio, setSelectedAudio] = useState("auto");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sourceNonce, setSourceNonce] = useState(0);
  const [debugInfo, setDebugInfo] = useState<string>("");
  const [lastPlayError, setLastPlayError] = useState<string | null>(null);
  const resumeTimeRef = useRef<number | null>(null);
  const activeSubtitleId =
    selectedSubtitle === "off"
      ? "off"
      : selectedSubtitle === "auto"
        ? getPreferredSubtitleId(subtitleTracks)
        : subtitleTracks.some((track) => track.id === selectedSubtitle)
          ? selectedSubtitle
          : getPreferredSubtitleId(subtitleTracks);
  const activeAudioId =
    selectedAudio === "auto"
      ? getPreferredAudioId(audioTracks)
      : audioTracks.some((track) => track.id === selectedAudio)
        ? selectedAudio
        : getPreferredAudioId(audioTracks);
  const activeAudioTrack = audioTracks.find((track) => track.id === activeAudioId) ?? null;
  const playbackSrc =
    activeAudioTrack && audioTracks.length > 0
      ? appendQueryParam(src, "audio", activeAudioTrack.id)
      : src;
  const effectivePlaybackMode =
    playbackMode === "transcode" || (activeAudioTrack !== null && !activeAudioTrack.is_default)
      ? "transcode"
      : "direct";

  function persistAudioPreferences(nextVolume: number, nextMuted: boolean) {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(PLAYER_VOLUME_KEY, String(nextVolume));
    window.localStorage.setItem(PLAYER_MUTED_KEY, String(nextMuted));
  }

  const ensureAudiblePlayback = useCallback((video: HTMLVideoElement) => {
    const nextVolume = video.volume > 0 ? video.volume : DEFAULT_AUDIBLE_VOLUME;
    video.defaultMuted = false;
    video.muted = false;
    video.volume = nextVolume;
    setVolume(nextVolume);
    setIsMuted(false);
    persistAudioPreferences(nextVolume, false);
  }, [setIsMuted, setVolume]);

  const waitForCanPlay = useCallback((video: HTMLVideoElement) => {
    if (video.readyState >= HAVE_CURRENT_DATA) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      const onCanPlay = () => {
        video.removeEventListener("canplay", onCanPlay);
        resolve();
      };
      video.addEventListener("canplay", onCanPlay, { once: true });
    });
  }, []);

  const clearControlsTimeout = useCallback(() => {
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
      controlsTimeoutRef.current = null;
    }
  }, []);

  const scheduleControlsHide = useCallback(() => {
    clearControlsTimeout();
    if (!isPlaying) {
      return;
    }

    controlsTimeoutRef.current = setTimeout(() => {
      setShowControls(false);
    }, 3000);
  }, [clearControlsTimeout, isPlaying, setShowControls]);

  function handleMouseMove() {
    setShowControls(true);
    scheduleControlsHide();
  }

  const handleSeek = useCallback((value: number[]) => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    const nextTime = value[0] ?? 0;
    video.currentTime = nextTime;
    setCurrentTime(nextTime);
  }, [setCurrentTime]);

  const handleVolumeChange = useCallback((value: number[]) => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    const nextVolume = value[0] ?? 0;
    video.volume = nextVolume;
    video.muted = nextVolume === 0;
    setVolume(nextVolume);
    setIsMuted(nextVolume === 0);
    persistAudioPreferences(nextVolume, nextVolume === 0);
  }, [setIsMuted, setVolume]);

  const adjustVolume = useCallback((delta: number) => {
    setVolume((prev) => {
      const nextVolume = Math.max(0, Math.min(1, prev + delta));
      handleVolumeChange([nextVolume]);
      return nextVolume;
    });
  }, [handleVolumeChange, setVolume]);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    persistAudioPreferences(video.volume, nextMuted);
    if (!nextMuted && video.volume === 0) {
      video.volume = DEFAULT_AUDIBLE_VOLUME;
      setVolume(DEFAULT_AUDIBLE_VOLUME);
      persistAudioPreferences(DEFAULT_AUDIBLE_VOLUME, false);
    }
  }, [setIsMuted, setVolume]);

  const toggleFullscreen = useCallback(async () => {
    if (!containerRef.current) {
      return;
    }

    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }

    await containerRef.current.requestFullscreen();
  }, []);

  const togglePictureInPicture = useCallback(async () => {
    const video = videoRef.current;
    if (!video || typeof document === "undefined" || !document.pictureInPictureEnabled) {
      return;
    }

    if (document.pictureInPictureElement) {
      await document.exitPictureInPicture();
      return;
    }

    await video.requestPictureInPicture();
  }, []);

  const skip = useCallback((seconds: number) => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    const nextTime = Math.max(0, Math.min(video.duration || duration, video.currentTime + seconds));
    video.currentTime = nextTime;
    setCurrentTime(nextTime);
  }, [duration, setCurrentTime]);

  const setRate = useCallback((nextRate: number) => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    video.playbackRate = nextRate;
    setPlaybackRate(nextRate);
    window.localStorage.setItem(PLAYER_RATE_KEY, String(nextRate));
  }, [setPlaybackRate]);

  const shiftRate = useCallback((direction: -1 | 1) => {
    const currentIndex = PLAYBACK_RATES.findIndex((rate) => rate === playbackRate);
    const safeIndex = currentIndex === -1 ? PLAYBACK_RATES.indexOf(1) : currentIndex;
    const nextIndex = Math.max(0, Math.min(PLAYBACK_RATES.length - 1, safeIndex + direction));
    setRate(PLAYBACK_RATES[nextIndex] ?? 1);
  }, [playbackRate, setRate]);

  const handlePlayPause = useCallback(async () => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    try {
      if (video.paused) {
        ensureAudiblePlayback(video);
        try {
          await waitForCanPlay(video);
          await video.play();
          setLastPlayError(null);
        } catch (err) {
          const message = err instanceof Error ? err.message : "No se pudo iniciar la reproduccion.";
          setLastPlayError(message);
          setNativeControlsForced(true);
          throw err;
        }
      } else {
        video.pause();
      }
      setErrorMessage(null);
    } catch {
      setErrorMessage("El navegador no pudo iniciar la reproduccion de este archivo.");
    }
  }, [ensureAudiblePlayback, setErrorMessage, waitForCanPlay]);

  const attemptAutoPlay = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      await waitForCanPlay(video);
      await video.play();
      setLastPlayError(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "No se pudo iniciar la reproduccion.";
      setLastPlayError(message);
      setNativeControlsForced(true);
    }
  }, [waitForCanPlay]);
  const toggleSubtitles = useCallback(() => {
    if (subtitleTracks.length === 0) {
      return;
    }

    setSelectedSubtitle((current) =>
      current === "off" ? "auto" : "off",
    );
  }, [setSelectedSubtitle, subtitleTracks.length]);

  function retryPlayback() {
    setErrorMessage(null);
    setIsLoading(true);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
    setSelectedSubtitle("auto");
    setSelectedAudio("auto");
    setSourceNonce((value) => value + 1);
  }

  function changeAudioTrack(nextAudioId: string) {
    const video = videoRef.current;
    if (video) {
      resumeTimeRef.current = video.currentTime;
    }
    setSelectedAudio(nextAudioId);
  }

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    if (useNativeControls) {
      return;
    }

    let hls: Hls | null = null;
    video.pause();
    video.removeAttribute("src");
    video.load();

    if (isHlsSource(playbackSrc)) {
      if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = playbackSrc;
      } else if (Hls.isSupported()) {
        hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
        });
        hls.attachMedia(video);
        hls.on(Hls.Events.MEDIA_ATTACHED, () => {
          hls?.loadSource(playbackSrc);
        });
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (!data.fatal) {
            return;
          }

          setErrorMessage("No se pudo reproducir este stream HLS.");
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              hls?.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              hls?.recoverMediaError();
              break;
            default:
              hls?.destroy();
              break;
          }
        });
      } else {
        queueMicrotask(() => {
          setErrorMessage("Este navegador no soporta HLS para este video.");
        });
      }
    } else {
      video.src = playbackSrc;
    }

    video.load();

    return () => {
      hls?.destroy();
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [playbackSrc, sourceNonce, useNativeControls]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    if (useNativeControls) {
      return;
    }

    // Solo actualizamos volume y playbackRate desde el estado
    // muted se maneja a través de handleVolumeChange y toggleMute
    // para evitar conflictos con ensureAudiblePlayback
    video.volume = volume;
    video.playbackRate = playbackRate;
  }, [playbackRate, useNativeControls, volume]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    if (useNativeControls) {
      return;
    }

    const updateDebugInfo = () => {
      // Use getAudioTracks() which is more widely supported than audioTracks property
      const audioTracksCount = audioTracks.length;
      const audioTrackLabel = activeAudioTrack?.label || 'none';
      
      setDebugInfo(
        `muted: ${video.muted}, defaultMuted: ${video.defaultMuted}, volume: ${video.volume}, paused: ${video.paused}
audioTracks: ${audioTracksCount} (selected: ${audioTrackLabel}), isMuted state: ${isMuted}, volume state: ${volume}
mode: ${effectivePlaybackMode}, src: ${playbackSrc}, audioId: ${activeAudioId}
readyState: ${video.readyState}, networkState: ${video.networkState}, error: ${video.error ? video.error.code : 'none'}`
      );
    };

    const handleLoadedMetadata = () => {
      setDuration(Number.isFinite(video.duration) ? video.duration : 0);
      // Guarantee audible start unless the user explicitly has muted state
      if (!isMuted) {
        ensureAudiblePlayback(video);
      } else {
        video.defaultMuted = true;
        video.muted = true;
      }
      const resumeTime = resumeTimeRef.current;
      const desiredTime =
        resumeTime !== null && resumeTime > 0 ? resumeTime : initialProgress;
      if (desiredTime > 0 && Number.isFinite(video.duration) && desiredTime < video.duration) {
        video.currentTime = desiredTime;
      }
      resumeTimeRef.current = null;
      setCurrentTime(video.currentTime || 0);
      setIsLoading(false);
      updateDebugInfo();
      void attemptAutoPlay();
    };

    const handleTimeUpdate = () => {
      setCurrentTime(video.currentTime);
      onProgress?.(video.currentTime);
    };

    const handlePlay = () => {
      setIsPlaying(true);
      scheduleControlsHide();
    };

    const handlePause = () => {
      setIsPlaying(false);
      clearControlsTimeout();
      setShowControls(true);
    };

    const handleEnded = () => {
      setIsPlaying(false);
      clearControlsTimeout();
      setShowControls(true);
    };

    const handleWaiting = () => setIsLoading(true);
    const handlePlaying = () => setIsLoading(false);
    const handleVolumeUpdated = () => {
          setVolume(video.volume);
          setIsMuted(video.muted);
          persistAudioPreferences(video.volume, video.muted);
          updateDebugInfo();
        };
    const handleError = () => {
      setErrorMessage("Formato no soportado o archivo no reproducible en este navegador.");
      setIsLoading(false);
    };
    const handleEnterPiP = () => setIsPiP(true);
    const handleLeavePiP = () => setIsPiP(false);

    video.addEventListener("loadedmetadata", handleLoadedMetadata);
    video.addEventListener("timeupdate", handleTimeUpdate);
    video.addEventListener("play", handlePlay);
    video.addEventListener("pause", handlePause);
    video.addEventListener("ended", handleEnded);
    video.addEventListener("waiting", handleWaiting);
    video.addEventListener("playing", handlePlaying);
    video.addEventListener("canplay", handlePlaying);
    video.addEventListener("volumechange", handleVolumeUpdated);
    video.addEventListener("error", handleError);
    video.addEventListener("enterpictureinpicture", handleEnterPiP);
    video.addEventListener("leavepictureinpicture", handleLeavePiP);

    return () => {
      clearControlsTimeout();
      video.removeEventListener("loadedmetadata", handleLoadedMetadata);
      video.removeEventListener("timeupdate", handleTimeUpdate);
      video.removeEventListener("play", handlePlay);
      video.removeEventListener("pause", handlePause);
      video.removeEventListener("ended", handleEnded);
      video.removeEventListener("waiting", handleWaiting);
      video.removeEventListener("playing", handlePlaying);
      video.removeEventListener("canplay", handlePlaying);
      video.removeEventListener("volumechange", handleVolumeUpdated);
      video.removeEventListener("error", handleError);
      video.removeEventListener("enterpictureinpicture", handleEnterPiP);
      video.removeEventListener("leavepictureinpicture", handleLeavePiP);
    };
  }, [
    clearControlsTimeout,
    initialProgress,
    onProgress,
    scheduleControlsHide,
    audioTracks.length,
    isMuted,
    volume,
    activeAudioId,
    activeAudioTrack?.label,
    effectivePlaybackMode,
    playbackSrc,
    ensureAudiblePlayback,
    useNativeControls,
    attemptAutoPlay,
  ]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || initialProgress <= 0 || video.readyState < 1) {
      return;
    }

    if (useNativeControls) {
      return;
    }

    if (initialProgress < video.duration) {
      video.currentTime = initialProgress;
    }
  }, [initialProgress, playbackSrc, useNativeControls]);

  useEffect(() => {
    const tracks = videoRef.current?.textTracks;
    if (!tracks) {
      return;
    }

    if (useNativeControls) {
      return;
    }

    for (let index = 0; index < tracks.length; index += 1) {
      const track = tracks[index];
      const subtitle = subtitleTracks[index];
      if (!track) {
        continue;
      }

      applyTextTrackMode(
        track,
        subtitle && subtitle.id === activeSubtitleId ? "showing" : "disabled",
      );
    }
  }, [activeSubtitleId, subtitleTracks, useNativeControls]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    if (useNativeControls) {
      return;
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, [useNativeControls]);

  useEffect(() => {
    if (!("mediaSession" in navigator) || !("MediaMetadata" in window)) {
      return;
    }

    if (useNativeControls) {
      return;
    }

    navigator.mediaSession.metadata = new MediaMetadata({
      title,
      artwork: poster
        ? [
            {
              src: poster,
              sizes: "512x512",
              type: "image/jpeg",
            },
          ]
        : [],
    });
    navigator.mediaSession.setActionHandler("play", () => {
      void handlePlayPause();
    });
    navigator.mediaSession.setActionHandler("pause", () => {
      void handlePlayPause();
    });
    navigator.mediaSession.setActionHandler("seekbackward", () => {
      skip(-10);
    });
    navigator.mediaSession.setActionHandler("seekforward", () => {
      skip(10);
    });

    return () => {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.setActionHandler("play", null);
      navigator.mediaSession.setActionHandler("pause", null);
      navigator.mediaSession.setActionHandler("seekbackward", null);
      navigator.mediaSession.setActionHandler("seekforward", null);
    };
  }, [handlePlayPause, poster, skip, title, useNativeControls]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isEditableTarget(event.target)) {
        return;
      }

      switch (event.key) {
        case " ":
        case "k":
          event.preventDefault();
          void handlePlayPause();
          break;
        case "ArrowLeft":
        case "j":
          event.preventDefault();
          skip(-10);
          break;
        case "ArrowRight":
        case "l":
          event.preventDefault();
          skip(10);
          break;
        case "ArrowUp":
          event.preventDefault();
          adjustVolume(0.05);
          break;
        case "ArrowDown":
          event.preventDefault();
          adjustVolume(-0.05);
          break;
        case "m":
          event.preventDefault();
          toggleMute();
          break;
        case "f":
          event.preventDefault();
          void toggleFullscreen();
          break;
        case "p":
          event.preventDefault();
          void togglePictureInPicture();
          break;
        case "c":
          event.preventDefault();
          toggleSubtitles();
          break;
        case ",":
          event.preventDefault();
          shiftRate(-1);
          break;
        case ".":
          event.preventDefault();
          shiftRate(1);
          break;
        case "Home":
          event.preventDefault();
          handleSeek([0]);
          break;
        case "End":
          event.preventDefault();
          handleSeek([duration]);
          break;
      }
    };

    if (useNativeControls) {
      return;
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    adjustVolume,
    duration,
    handlePlayPause,
    handleSeek,
    shiftRate,
    skip,
    toggleFullscreen,
    toggleMute,
    togglePictureInPicture,
    toggleSubtitles,
    useNativeControls,
  ]);

  const nativePlayer = (
    <div className="relative h-full w-full bg-black">
      <video
        ref={videoRef}
        className="h-full w-full object-contain"
        poster={poster}
        controls
        preload="auto"
        onLoadedMetadata={(e) => {
          const video = e.currentTarget;
          ensureAudiblePlayback(video);
        }}
        onVolumeChange={() => {
          const video = videoRef.current;
          if (!video) return;
          setVolume(video.volume);
          setIsMuted(video.muted);
          persistAudioPreferences(video.volume, video.muted);
        }}
      >
        <source src={playbackSrc} />
        {subtitleTracks.map((track) => (
          <track
            key={track.id}
            kind="subtitles"
            src={`${track.url}${track.url.includes("?") ? "&" : "?"}rev=${SUBTITLE_TRACK_REVISION}`}
            label={track.label ?? track.language}
            srcLang={track.language}
            default={track.is_default}
          />
        ))}
      </video>
    </div>
  );

  if (useNativeControls || nativeControlsForced) {
    return nativePlayer;
  }

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full bg-black group"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => {
        if (isPlaying) {
          setShowControls(false);
        }
      }}
    >
      {/* Debug overlay - only visible in development */}
      {process.env.NODE_ENV === 'development' && debugInfo && (
        <div className="absolute top-4 right-4 z-50 bg-black/80 text-white text-xs p-2 rounded max-w-xs">
          <div className="font-mono whitespace-pre-wrap">{debugInfo}</div>
        </div>
      )}

      <video
        ref={videoRef}
        poster={poster}
        className="h-full w-full object-contain"
        muted={isMuted}
        controls={nativeControlsForced}
        onClick={() => {
          void handlePlayPause();
        }}
        playsInline
      >
        {subtitleTracks.map((track) => (
          <track
            key={track.id}
            kind="subtitles"
              src={`${track.url}${track.url.includes("?") ? "&" : "?"}rev=${SUBTITLE_TRACK_REVISION}`}
            srcLang={track.language}
            label={track.label}
          />
        ))}
      </video>

      {isLoading && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-16 w-16 rounded-full border-4 border-primary border-t-transparent animate-spin" />
        </div>
      )}

      {errorMessage && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70 p-6">
          <div className="max-w-md rounded-2xl border border-white/10 bg-black/80 p-6 text-white shadow-2xl">
            <div className="mb-3 flex items-center gap-3">
              <AlertCircle className="h-6 w-6 text-red-400" />
              <h2 className="text-lg font-semibold">Error de reproduccion</h2>
            </div>
            <p className="text-sm text-white/70">{errorMessage}</p>
            <button
              onClick={retryPlayback}
              className="mt-4 rounded-md bg-white px-4 py-2 text-sm font-medium text-black transition hover:bg-white/90"
            >
              Reintentar
            </button>
          </div>
        </div>
      )}

      {process.env.NODE_ENV === 'development' && (
        <div className="absolute bottom-4 left-4 z-50 flex flex-col gap-2 text-xs text-white/80">
          {lastPlayError && (
            <div className="rounded bg-red-500/20 px-2 py-1 border border-red-400/40">
              Play error: {lastPlayError}
            </div>
          )}
          <button
            className="rounded bg-white/10 px-3 py-1 hover:bg-white/20"
            onClick={() => {
              const video = videoRef.current;
              if (!video) return;
              ensureAudiblePlayback(video);
              video.defaultMuted = false;
              video.muted = false;
              video.volume = 1;
              video.load();
              waitForCanPlay(video)
                .then(() => video.play())
                .catch((err) => {
                  const message = err instanceof Error ? err.message : String(err);
                  setLastPlayError(message);
                  setNativeControlsForced(true);
                });
            }}
          >
            Force unmute & play
          </button>
          <button
            className="rounded bg-white/10 px-3 py-1 hover:bg-white/20"
            onClick={() => {
              const video = videoRef.current;
              if (!video) return;
              video.controls = !video.controls;
            }}
          >
            Toggle native controls
          </button>
        </div>
      )}

      {!isPlaying && !isLoading && !errorMessage && (
        <button
          onClick={() => {
            void handlePlayPause();
          }}
          className="absolute inset-0 flex items-center justify-center"
          aria-label="Play"
        >
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-foreground/20 backdrop-blur-sm transition-colors hover:bg-foreground/30">
            <Play className="ml-1 h-10 w-10 fill-current text-foreground" />
          </div>
        </button>
      )}

      <div
        className={cn(
          "absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-4 transition-opacity duration-300",
          showControls || !isPlaying ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-medium text-white">{title}</h2>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">
              {effectivePlaybackMode === "transcode" ? "Transcoding" : "Direct play"} • {isHlsSource(playbackSrc) ? "HLS" : "archivo local"} • {playbackRate}x
            </p>
          </div>
        </div>

        <div className="mb-4">
          <Slider
            value={[currentTime]}
            max={duration || 100}
            step={1}
            onValueChange={handleSeek}
            className="w-full cursor-pointer"
          />
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => {
                void handlePlayPause();
              }}
              className="text-white transition-colors hover:text-primary"
              aria-label={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? <Pause className="h-8 w-8" /> : <Play className="h-8 w-8 fill-current" />}
            </button>

            <button
              onClick={() => skip(-10)}
              className="text-white transition-colors hover:text-primary"
              aria-label="Rewind 10 seconds"
            >
              <SkipBack className="h-6 w-6" />
            </button>

            <button
              onClick={() => skip(10)}
              className="text-white transition-colors hover:text-primary"
              aria-label="Forward 10 seconds"
            >
              <SkipForward className="h-6 w-6" />
            </button>

            <div className="group/volume flex items-center gap-2">
              <button
                onClick={toggleMute}
                className="text-white transition-colors hover:text-primary"
                aria-label={isMuted ? "Unmute" : "Mute"}
              >
                {isMuted || volume === 0 ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}
              </button>
              <div className="w-0 overflow-hidden transition-all duration-200 group-hover/volume:w-24">
                <Slider
                  value={[isMuted ? 0 : volume]}
                  max={1}
                  step={0.05}
                  onValueChange={handleVolumeChange}
                  className="w-24"
                />
              </div>
            </div>

            <span className="text-sm text-white/80">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className={cn(
                    "rounded-md p-2 text-white transition-colors hover:text-primary",
                    audioTracks.length <= 1 && "opacity-50",
                  )}
                  aria-label="Audio tracks"
                >
                  <AudioLines className="h-6 w-6" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64 bg-card border-border text-foreground">
                <DropdownMenuLabel>Audio</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {audioTracks.length === 0 ? (
                  <DropdownMenuItem disabled>No hay pistas detectadas</DropdownMenuItem>
                ) : (
                  <DropdownMenuRadioGroup value={activeAudioId} onValueChange={changeAudioTrack}>
                    {audioTracks.map((track) => (
                      <DropdownMenuRadioItem key={track.id} value={track.id}>
                        {track.label}
                        {track.is_default ? <DropdownMenuShortcut>Default</DropdownMenuShortcut> : null}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className={cn(
                    "rounded-md p-2 text-white transition-colors hover:text-primary",
                    subtitleTracks.length === 0 && "opacity-50",
                  )}
                  aria-label="Subtitles"
                >
                  <Subtitles className="h-6 w-6" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 bg-card border-border text-foreground">
                <DropdownMenuLabel>Subtitulos</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {subtitleTracks.length === 0 ? (
                  <DropdownMenuItem disabled>No hay subtitulos detectados</DropdownMenuItem>
                ) : (
                  <DropdownMenuRadioGroup value={activeSubtitleId} onValueChange={setSelectedSubtitle}>
                    <DropdownMenuRadioItem value="off">Off</DropdownMenuRadioItem>
                    {subtitleTracks.map((track) => (
                      <DropdownMenuRadioItem key={track.id} value={track.id}>
                        {track.label}
                        <DropdownMenuShortcut>{track.format.toUpperCase()}</DropdownMenuShortcut>
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="rounded-md p-2 text-white transition-colors hover:text-primary" aria-label="Settings">
                  <Settings className="h-6 w-6" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64 bg-card border-border text-foreground">
                <DropdownMenuLabel>Velocidad</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={String(playbackRate)}
                  onValueChange={(value) => setRate(Number(value))}
                >
                  {PLAYBACK_RATES.map((rate) => (
                    <DropdownMenuRadioItem key={rate} value={String(rate)}>
                      {rate}x
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void togglePictureInPicture()}>
                  {isPiP ? "Salir de PiP" : "Picture in Picture"}
                  <DropdownMenuShortcut>P</DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuItem disabled>
                  Modo
                  <DropdownMenuShortcut>
                    {effectivePlaybackMode === "transcode" ? "Transcoding" : "Direct"}
                  </DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>Atajos</DropdownMenuLabel>
                <DropdownMenuItem disabled>
                  Buscar
                  <DropdownMenuShortcut>J / L</DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuItem disabled>
                  Velocidad
                  <DropdownMenuShortcut>, / .</DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuItem disabled>
                  Subtitulos
                  <DropdownMenuShortcut>C</DropdownMenuShortcut>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <button
              onClick={() => void togglePictureInPicture()}
              className="rounded-md p-2 text-white transition-colors hover:text-primary"
              aria-label={isPiP ? "Exit picture in picture" : "Picture in picture"}
            >
              <PictureInPicture2 className="h-6 w-6" />
            </button>

            <button
              onClick={() => void toggleFullscreen()}
              className="rounded-md p-2 text-white transition-colors hover:text-primary"
              aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            >
              {isFullscreen ? <Minimize className="h-6 w-6" /> : <Maximize className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
