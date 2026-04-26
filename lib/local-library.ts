import "server-only";

import fs from "node:fs/promises";
import { createReadStream } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { Readable } from "node:stream";
import { fetchTmdbMetadata } from "@/lib/tmdb";
import type { AudioTrack, Media, SubtitleTrack } from "@/lib/types";

const VIDEO_EXTENSIONS = new Set([
  ".mp4",
  ".mkv",
  ".avi",
  ".mov",
  ".webm",
  ".m4v",
  ".mpg",
  ".mpeg",
  ".wmv",
  ".flv",
]);

const SUBTITLE_EXTENSIONS = new Set([".srt", ".vtt"]);
const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  eng: "English",
  english: "English",
  ingles: "English",
  es: "Spanish",
  spa: "Spanish",
  esp: "Spanish",
  spanish: "Spanish",
  espanol: "Spanish",
  español: "Spanish",
  castellano: "Spanish",
  lat: "Spanish (LATAM)",
  esla: "Spanish (LATAM)",
  es419: "Spanish (LATAM)",
  mx: "Spanish (LATAM)",
  latino: "Spanish (LATAM)",
  latam: "Spanish (LATAM)",
  fr: "French",
  fra: "French",
  de: "German",
  ger: "German",
  it: "Italian",
  ita: "Italian",
  pt: "Portuguese",
  por: "Portuguese",
  ptbr: "Portuguese (BR)",
  br: "Portuguese (BR)",
  ja: "Japanese",
  jpn: "Japanese",
  jp: "Japanese",
  ko: "Korean",
  kor: "Korean",
  zh: "Chinese",
  zho: "Chinese",
};

const DISPLAY_LIBRARY_DIR = "/Downloads";
const LIBRARY_CANDIDATES = [
  process.env.MEDIAFLIX_LIBRARY_DIR,
  "/Downloads",
  path.join(process.env.HOME || "/home/bob", "Downloads"),
].filter(Boolean) as string[];
const MAX_SCAN_DEPTH = 4;
const CACHE_TTL_MS = 5000;
const RESOLVED_LIBRARY_DIR_STATE = {
  value: LIBRARY_CANDIDATES[0] || "/Downloads",
};

let cache:
  | {
      expiresAt: number;
      media: LocalLibraryMedia[];
    }
  | null = null;
const playbackInfoCache = new Map<string, PlaybackInfo>();

export interface LocalLibraryMedia extends Media {
  is_local: true;
  library_path: string;
  category_name: string;
  subtitle_tracks: SubtitleTrack[];
  audio_tracks: AudioTrack[];
}

interface PlaybackInfo {
  mode: "direct" | "transcode";
  codecName: string | null;
  pixelFormat: string | null;
  audioTracks: AudioTrack[];
}

function isDirectPlayAudioCodecSupported(
  extension: string,
  codecName: string | null | undefined,
) {
  const normalizedCodec = (codecName || "").trim().toLowerCase();

  if (!normalizedCodec) {
    return false;
  }

  if (extension === ".webm") {
    return normalizedCodec === "opus" || normalizedCodec === "vorbis";
  }

  return (
    normalizedCodec === "aac" ||
    normalizedCodec === "mp3" ||
    normalizedCodec === "mp2" ||
    normalizedCodec === "mp4a"
  );
}

function buildMediaId(relativePath: string) {
  return `local-${createHash("sha1").update(relativePath).digest("hex").slice(0, 24)}`;
}

function buildSubtitleId(relativePath: string) {
  return `subtitle-${createHash("sha1").update(relativePath).digest("hex").slice(0, 24)}`;
}

function buildAudioTrackId(streamIndex: number) {
  return `audio-${streamIndex}`;
}

function prettifyTitle(fileName: string) {
  return fileName
    .replace(path.extname(fileName), "")
    .replace(/[._]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractEpisodeMarker(fileName: string) {
  const baseName = fileName.replace(path.extname(fileName), "");
  const match =
    baseName.match(/\bS(\d{1,2})E(\d{1,2})\b/i) ??
    baseName.match(/\b(\d{1,2})x(\d{1,2})\b/i);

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
    label: `S${String(seasonNumber).padStart(2, "0")}E${String(episodeNumber).padStart(2, "0")}`,
  };
}

function buildDisplayTitle(fileName: string, metadataTitle: string | null) {
  const fallbackTitle = prettifyTitle(fileName);
  const baseTitle = metadataTitle || fallbackTitle;
  const episodeMarker = extractEpisodeMarker(fileName);

  if (!episodeMarker) {
    return baseTitle;
  }

  if (baseTitle.toLowerCase().includes(episodeMarker.label.toLowerCase())) {
    return baseTitle;
  }

  return `${baseTitle} ${episodeMarker.label}`;
}

function inferLocalMediaType(
  fileName: string,
  metadataType: LocalLibraryMedia["type"] | null | undefined,
): LocalLibraryMedia["type"] {
  if (metadataType) {
    return metadataType;
  }

  return extractEpisodeMarker(fileName) ? "series" : "movie";
}

function getCategoryName(relativePath: string) {
  const segments = relativePath.split(path.sep).filter(Boolean);
  return segments.length > 1 ? segments[0] : "Biblioteca local";
}

function simplifyMediaStem(value: string) {
  return value
    .toLowerCase()
    .replace(/\b\d{3,4}p\b/g, " ")
    .replace(/\bweb[-.\s]?dl\b/g, " ")
    .replace(/\bweb[-.\s]?rip\b/g, " ")
    .replace(/\bbluray\b/g, " ")
    .replace(/\bbdrip\b/g, " ")
    .replace(/\bbrrip\b/g, " ")
    .replace(/\bdvdrip\b/g, " ")
    .replace(/\bhdri?p\b/g, " ")
    .replace(/\bremux\b/g, " ")
    .replace(/\bx26[45]\b/g, " ")
    .replace(/\bh\.?26[45]\b/g, " ")
    .replace(/\baac[.\d]*\b/g, " ")
    .replace(/\bddp?[.\d]*\b/g, " ")
    .replace(/\btruehd\b/g, " ")
    .replace(/\bdts(?:-hd)?\b/g, " ")
    .replace(/\batmos\b/g, " ")
    .replace(/\bhevc\b/g, " ")
    .replace(/\b10bit\b/g, " ")
    .replace(/\bproper\b/g, " ")
    .replace(/\brepack\b/g, " ")
    .replace(/\binternal\b/g, " ")
    .replace(/\bws\b/g, " ")
    .replace(/\bno\s*rar\b/g, " ")
    .replace(/\b(?:caffeine|lama|dh|ytsmx|rarbg|hairypussy|x0r)\b/g, " ")
    .replace(/[._[\]-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractSubtitleSuffix(videoBase: string, subtitleBase: string) {
  const directSuffix = subtitleBase.slice(videoBase.length).replace(/^[.\s_-]+/, "");
  if (directSuffix) {
    return directSuffix;
  }

  const simplifiedVideoBase = simplifyMediaStem(videoBase);
  const simplifiedSubtitleBase = simplifyMediaStem(subtitleBase);

  if (simplifiedSubtitleBase === simplifiedVideoBase) {
    return "";
  }

  if (simplifiedSubtitleBase.startsWith(`${simplifiedVideoBase} `)) {
    return simplifiedSubtitleBase.slice(simplifiedVideoBase.length).trim();
  }

  const subtitleTokens = subtitleBase.split(/[^a-z0-9]+/i).filter(Boolean);
  const languageTokens = subtitleTokens.filter((token) => {
    const normalizedToken = token.toLowerCase();
    return normalizedToken in LANGUAGE_LABELS;
  });

  return languageTokens.join(" ");
}

function normalizeSubtitleLanguage(suffix: string) {
  const trimmedSuffix = suffix.trim();
  const normalized = trimmedSuffix.toLowerCase().replace(/[^a-z0-9]+/g, "");

  if (!normalized) {
    return { label: "Subtitulos", language: "und" };
  }

  const parts = trimmedSuffix
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .filter(Boolean);
  const candidates = [...parts, normalized];

  for (const candidate of candidates) {
    if (candidate in LANGUAGE_LABELS) {
      const label = LANGUAGE_LABELS[candidate];
      return {
        label,
        language: label.startsWith("Spanish") ? "es" : candidate.slice(0, 2) || "und",
      };
    }
  }

  return {
    label: LANGUAGE_LABELS[normalized] || suffix.replace(/[._-]+/g, " ").trim(),
    language: normalized.slice(0, 2) || "und",
  };
}

function normalizeLanguageLabel(language: string | undefined) {
  const normalized = (language || "").trim().toLowerCase();
  if (!normalized) {
    return { label: "Unknown", language: "und" };
  }

  const mapped = LANGUAGE_LABELS[normalized];
  if (mapped) {
    return {
      label: mapped,
      language: mapped.startsWith("Spanish") ? "es" : normalized.slice(0, 2) || "und",
    };
  }

  return {
    label: language || "Unknown",
    language: normalized.slice(0, 2) || "und",
  };
}

function buildAudioTracks(
  streams: Array<{
    index?: number;
    codec_type?: string;
    disposition?: { default?: number };
    tags?: Record<string, string | undefined>;
  }> = [],
): AudioTrack[] {
  const audioStreams = streams.filter((stream) => stream.codec_type === "audio");

  return audioStreams.map((stream, position) => {
    const streamIndex = stream.index ?? position + 1;
    const languageTag = stream.tags?.language || stream.tags?.LANGUAGE;
    const titleTag = stream.tags?.title || stream.tags?.TITLE;
    const normalizedLanguage = normalizeLanguageLabel(languageTag);
    const title = titleTag?.trim();
    const isCommentary = title ? /commentary/i.test(title) : false;
    const baseLabel = title
      ? `${normalizedLanguage.label}${isCommentary ? ` • ${title}` : ` • ${title}`}`
      : normalizedLanguage.label;

    return {
      id: buildAudioTrackId(streamIndex),
      label: baseLabel,
      language: normalizedLanguage.language,
      stream_index: streamIndex,
      is_default:
        stream.disposition?.default === 1 ||
        (!audioStreams.some((item) => item.disposition?.default === 1) && position === 0),
    };
  });
}

function matchesVideoBasename(videoBase: string, subtitleBase: string) {
  const normalizedVideoBase = videoBase.toLowerCase();
  const normalizedSubtitleBase = subtitleBase.toLowerCase();
  const simplifiedVideoBase = simplifyMediaStem(videoBase);
  const simplifiedSubtitleBase = simplifyMediaStem(subtitleBase);

  return (
    normalizedSubtitleBase === normalizedVideoBase ||
    normalizedVideoBase.startsWith(`${normalizedSubtitleBase}.`) ||
    normalizedVideoBase.startsWith(`${normalizedSubtitleBase} `) ||
    normalizedVideoBase.startsWith(`${normalizedSubtitleBase}_`) ||
    normalizedVideoBase.startsWith(`${normalizedSubtitleBase}-`) ||
    normalizedSubtitleBase.startsWith(`${normalizedVideoBase}.`) ||
    normalizedSubtitleBase.startsWith(`${normalizedVideoBase} `) ||
    normalizedSubtitleBase.startsWith(`${normalizedVideoBase}_`) ||
    normalizedSubtitleBase.startsWith(`${normalizedVideoBase}-`) ||
    simplifiedSubtitleBase === simplifiedVideoBase ||
    simplifiedSubtitleBase.startsWith(`${simplifiedVideoBase} `) ||
    simplifiedVideoBase.startsWith(`${simplifiedSubtitleBase} `)
  );
}

function buildSubtitleTracks(
  rootDir: string,
  filePath: string,
  entries: { name: string; isFile(): boolean }[],
): SubtitleTrack[] {
  const videoBase = path.basename(filePath, path.extname(filePath));
  const dirPath = path.dirname(filePath);
  const mediaId = buildMediaId(path.relative(rootDir, filePath));

  const tracks = entries
    .filter((entry) => entry.isFile())
    .filter((entry) => SUBTITLE_EXTENSIONS.has(path.extname(entry.name).toLowerCase()))
    .filter((entry) => matchesVideoBasename(videoBase, path.basename(entry.name, path.extname(entry.name))))
    .map((entry) => {
      const subtitlePath = path.join(dirPath, entry.name);
      const subtitleRelativePath = path.relative(rootDir, subtitlePath);
      const subtitleBase = path.basename(entry.name, path.extname(entry.name));
      const suffix = extractSubtitleSuffix(videoBase, subtitleBase);
      const { label, language } = normalizeSubtitleLanguage(suffix);

      return {
        id: buildSubtitleId(subtitleRelativePath),
        label,
        language,
        url: `/api/library/subtitles/${mediaId}/${buildSubtitleId(subtitleRelativePath)}`,
        format: path.extname(entry.name).toLowerCase() === ".srt" ? ("srt" as const) : ("vtt" as const),
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));

  const hasSpanish = tracks.some((track) => track.language === "es");
  const hasEnglish = tracks.some((track) => track.language === "en");

  return tracks.map((track) => {
    if (track.language !== "und") {
      return track;
    }

    if (hasSpanish && !hasEnglish) {
      return {
        ...track,
        label: "English",
        language: "en",
      };
    }

    return track;
  });
}

async function toPublicMedia(
  rootDir: string,
  filePath: string,
  stats: { mtime: Date },
  directoryEntries: { name: string; isFile(): boolean }[],
): Promise<LocalLibraryMedia> {
  const relativePath = path.relative(rootDir, filePath);
  const fileName = path.basename(filePath);
  const categoryName = getCategoryName(relativePath);
  const streamUrl = `/api/library/video/${buildMediaId(relativePath)}`;
  const tmdbMetadata = await fetchTmdbMetadata(fileName);
  const subtitleTracks = buildSubtitleTracks(rootDir, filePath, directoryEntries);
  const playbackInfo = await getPlaybackInfo(filePath);

  return {
    id: buildMediaId(relativePath),
    title: buildDisplayTitle(fileName, tmdbMetadata?.title || null),
    description:
      tmdbMetadata?.description ||
      `Archivo local en ${DISPLAY_LIBRARY_DIR}/${relativePath.split(path.sep).join("/")}`,
    type: inferLocalMediaType(fileName, tmdbMetadata?.type),
    poster_url: tmdbMetadata?.posterUrl || null,
    backdrop_url: tmdbMetadata?.backdropUrl || null,
    trailer_url: null,
    video_url: streamUrl,
    release_year: tmdbMetadata?.releaseYear || null,
    rating: "Local",
    duration_minutes: null,
    created_at: stats.mtime.toISOString(),
    is_local: true,
    library_path: relativePath.split(path.sep).join("/"),
    category_name: categoryName,
    subtitle_tracks: subtitleTracks,
    audio_tracks: playbackInfo.audioTracks,
    playback_mode: playbackInfo.mode,
  };
}

async function resolveLibraryDir() {
  for (const candidate of LIBRARY_CANDIDATES) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      continue;
    }
  }

  return LIBRARY_CANDIDATES[0] || "/Downloads";
}

async function walkDirectory(
  rootDir: string,
  dir: string,
  depth: number,
  acc: LocalLibraryMedia[],
) {
  if (depth > MAX_SCAN_DEPTH) {
    return;
  }

  const entries = await fs.readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    const entryPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      await walkDirectory(rootDir, entryPath, depth + 1, acc);
      continue;
    }

    if (!entry.isFile()) {
      continue;
    }

    const ext = path.extname(entry.name).toLowerCase();
    if (!VIDEO_EXTENSIONS.has(ext)) {
      continue;
    }

    const stats = await fs.stat(entryPath);
    acc.push(await toPublicMedia(rootDir, entryPath, { mtime: stats.mtime }, entries));
  }
}

export async function scanLocalLibrary(forceRefresh = false) {
  if (!forceRefresh && cache && cache.expiresAt > Date.now()) {
    return cache.media;
  }

  try {
    const resolvedDir = await resolveLibraryDir();
    const results: LocalLibraryMedia[] = [];
    RESOLVED_LIBRARY_DIR_STATE.value = resolvedDir;
    await walkDirectory(resolvedDir, resolvedDir, 0, results);

    results.sort((a, b) => {
      const dateDiff =
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      return dateDiff !== 0 ? dateDiff : a.title.localeCompare(b.title);
    });

    cache = {
      expiresAt: Date.now() + CACHE_TTL_MS,
      media: results,
    };

    return results;
  } catch {
    cache = { expiresAt: Date.now() + CACHE_TTL_MS, media: [] };
    return [];
  }
}

export async function findLocalMediaById(id: string) {
  const media = await scanLocalLibrary();
  return media.find((item) => item.id === id) ?? null;
}

export async function getLocalMediaFileById(id: string) {
  const media = await findLocalMediaById(id);
  if (!media?.library_path) {
    return null;
  }

  const resolvedDir = RESOLVED_LIBRARY_DIR_STATE.value;
  const resolved = path.resolve(resolvedDir, media.library_path);
  if (!resolved.startsWith(path.resolve(resolvedDir))) {
    return null;
  }

  return resolved;
}

export async function getLocalSubtitleFileByIds(mediaId: string, subtitleId: string) {
  const videoFilePath = await getLocalMediaFileById(mediaId);
  if (!videoFilePath) {
    return null;
  }

  const resolvedDir = RESOLVED_LIBRARY_DIR_STATE.value;
  const dirPath = path.dirname(videoFilePath);
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  const subtitleTracks = buildSubtitleTracks(resolvedDir, videoFilePath, entries);
  const track = subtitleTracks.find((item) => item.id === subtitleId);
  if (!track) {
    return null;
  }

  const fileName = path.basename(new URL(track.url, "http://localhost").pathname);
  if (fileName !== subtitleId) {
    return null;
  }

  for (const entry of entries) {
    if (!entry.isFile()) {
      continue;
    }

    const candidatePath = path.join(dirPath, entry.name);
    const candidateRelativePath = path.relative(resolvedDir, candidatePath);
    if (buildSubtitleId(candidateRelativePath) !== subtitleId) {
      continue;
    }

    const resolved = path.resolve(candidatePath);
    if (!resolved.startsWith(path.resolve(resolvedDir))) {
      return null;
    }

    return resolved;
  }

  return null;
}

export function getLocalLibraryConfig() {
  return {
    displayDir: DISPLAY_LIBRARY_DIR,
    resolvedDir: RESOLVED_LIBRARY_DIR_STATE.value,
    maxDepth: MAX_SCAN_DEPTH,
  };
}

export function getContentType(filePath: string) {
  switch (path.extname(filePath).toLowerCase()) {
    case ".mp4":
    case ".m4v":
      return "video/mp4";
    case ".mkv":
      return "video/x-matroska";
    case ".avi":
      return "video/x-msvideo";
    case ".mov":
      return "video/quicktime";
    case ".webm":
      return "video/webm";
    case ".wmv":
      return "video/x-ms-wmv";
    case ".flv":
      return "video/x-flv";
    case ".mpg":
    case ".mpeg":
      return "video/mpeg";
    default:
      return "application/octet-stream";
  }
}

async function probeFile(filePath: string) {
  return await new Promise<{
    streams?: Array<{
      index?: number;
      codec_name?: string;
      codec_type?: string;
      profile?: string;
      pix_fmt?: string;
      disposition?: { default?: number };
      tags?: Record<string, string | undefined>;
    }>;
  }>((resolve) => {
    const child = spawn("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "stream=index,codec_name,codec_type,profile,pix_fmt:stream_disposition=default:stream_tags=language,title",
      "-of",
      "json",
      filePath,
    ]);

    let stdout = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.on("error", () => resolve({}));
    child.on("close", () => {
      try {
        resolve(JSON.parse(stdout || "{}"));
      } catch {
        resolve({});
      }
    });
  });
}

export async function getPlaybackInfo(filePath: string): Promise<PlaybackInfo> {
  const cached = playbackInfoCache.get(filePath);
  if (cached) {
    return cached;
  }

  const ext = path.extname(filePath).toLowerCase();
  const probed = await probeFile(filePath);
  const defaultInfo: PlaybackInfo = {
    mode: "direct",
    codecName: null,
    pixelFormat: null,
    audioTracks: buildAudioTracks(probed.streams),
  };

  if (ext !== ".mp4" && ext !== ".webm" && ext !== ".m4v") {
    const info = { ...defaultInfo, mode: "transcode" as const };
    playbackInfoCache.set(filePath, info);
    return info;
  }

  const videoStream = probed.streams?.find((stream) => stream.codec_type === "video");
  const audioStreams = probed.streams?.filter((stream) => stream.codec_type === "audio") ?? [];
  const defaultAudioStream =
    audioStreams.find((stream) => stream.disposition?.default === 1) ?? audioStreams[0] ?? null;
  const codecName = videoStream?.codec_name ?? null;
  const pixelFormat = videoStream?.pix_fmt ?? null;
  const defaultAudioCodec = defaultAudioStream?.codec_name ?? null;
  const requiresTranscoding =
    codecName === "hevc" ||
    codecName === "av1" ||
    pixelFormat?.includes("10") ||
    pixelFormat?.includes("12") ||
    pixelFormat === "yuv444p" ||
    (defaultAudioStream !== null && !isDirectPlayAudioCodecSupported(ext, defaultAudioCodec));

  const info: PlaybackInfo = {
    mode: requiresTranscoding ? "transcode" : "direct",
    codecName,
    pixelFormat,
    audioTracks: defaultInfo.audioTracks,
  };
  playbackInfoCache.set(filePath, info);
  return info;
}

export function getSubtitleContentType(filePath: string) {
  return path.extname(filePath).toLowerCase() === ".srt" ? "application/x-subrip" : "text/vtt";
}

export function decodeSubtitleBuffer(buffer: Buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return new TextDecoder("utf-8").decode(buffer);
  }

  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(buffer);
  }

  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(buffer);
  }

  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1252").decode(buffer);
  }
}

export function convertSrtToVtt(input: string) {
  const normalized = input.replace(/^\uFEFF/, "").replace(/\r+/g, "");
  return `WEBVTT\n\n${normalized.replace(
    /(\d{2}:\d{2}:\d{2}),(\d{3})/g,
    "$1.$2",
  )}`;
}

export async function openFileStream(filePath: string, start: number, end: number) {
  return Readable.toWeb(createReadStream(filePath, { start, end })) as ReadableStream;
}

export async function openTranscodeStream(
  filePath: string,
  options?: {
    audioStreamIndex?: number | null;
    signal?: AbortSignal;
  },
) {
  const audioMapTarget =
    typeof options?.audioStreamIndex === "number"
      ? `0:${options.audioStreamIndex}`
      : "0:a:0?";
  const ffmpeg = spawn("ffmpeg", [
    "-v",
    "error",
    "-i",
    filePath,
    "-map",
    "0:v:0",
    "-map",
    audioMapTarget,
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "23",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "160k",
    "-ac",
    "2",
    "-ar",
    "48000",
    "-movflags",
    "frag_keyframe+empty_moov+faststart",
    "-f",
    "mp4",
    "pipe:1",
  ], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  let stderr = "";
  let streamClosed = false;
  let processClosed = false;

  return new ReadableStream<Uint8Array>({
    start(controller) {
      const closeStream = () => {
        if (streamClosed) {
          return;
        }

        streamClosed = true;
        controller.close();
      };

      const failStream = (error: Error) => {
        if (streamClosed) {
          return;
        }

        streamClosed = true;
        controller.error(error);
      };

      const cleanup = () => {
        ffmpeg.stdout.removeListener("data", handleStdoutData);
        ffmpeg.stdout.removeListener("end", handleStdoutEnd);
        ffmpeg.stdout.removeListener("error", handleStdoutError);
        ffmpeg.stderr.removeListener("data", handleStderrData);
        ffmpeg.removeListener("close", handleProcessClose);
        ffmpeg.removeListener("error", handleProcessError);
        options?.signal?.removeEventListener("abort", handleAbort);
      };

      const stopProcess = () => {
        if (processClosed || ffmpeg.killed) {
          return;
        }

        ffmpeg.kill("SIGKILL");
      };

      const handleStdoutData = (chunk: Buffer) => {
        if (streamClosed) {
          return;
        }

        controller.enqueue(new Uint8Array(chunk));
      };

      const handleStdoutEnd = () => {
        cleanup();
        closeStream();
      };

      const handleStdoutError = (error: Error) => {
        cleanup();
        failStream(error);
        stopProcess();
      };

      const handleStderrData = (chunk: Buffer) => {
        stderr += chunk.toString();
      };

      const handleProcessClose = (code: number | null) => {
        processClosed = true;
        cleanup();

        if (streamClosed) {
          return;
        }

        if (code === 0 || options?.signal?.aborted) {
          closeStream();
          return;
        }

        failStream(new Error(stderr.trim() || `ffmpeg exited with code ${code ?? "unknown"}`));
      };

      const handleProcessError = (error: Error) => {
        processClosed = true;
        cleanup();
        failStream(error);
      };

      const handleAbort = () => {
        cleanup();
        closeStream();
        stopProcess();
      };

      ffmpeg.stdout.on("data", handleStdoutData);
      ffmpeg.stdout.on("end", handleStdoutEnd);
      ffmpeg.stdout.on("error", handleStdoutError);
      ffmpeg.stderr.on("data", handleStderrData);
      ffmpeg.on("close", handleProcessClose);
      ffmpeg.on("error", handleProcessError);
      options?.signal?.addEventListener("abort", handleAbort);

      if (options?.signal?.aborted) {
        handleAbort();
      }
    },
    cancel() {
      if (!processClosed && !ffmpeg.killed) {
        ffmpeg.kill("SIGKILL");
      }
    },
  });
}
