import "server-only";

type TmdbMediaType = "movie" | "tv";
type TmdbSearchEndpoint = "movie" | "tv" | "multi";

interface TmdbSearchResult {
  media_type?: TmdbMediaType;
  name?: string;
  title?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
}

interface TmdbSearchResponse {
  results?: TmdbSearchResult[];
}

interface TmdbMetadata {
  title: string | null;
  description: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  releaseYear: number | null;
  type: "movie" | "series" | null;
}

interface ParsedQuery {
  cleaned: string;
  year: number | null;
  isEpisode: boolean;
  seriesTitle: string | null;
  candidates: string[];
}

const TMDB_API_KEY = process.env.TMDB_API_KEY?.trim();
const TMDB_READ_ACCESS_TOKEN = process.env.TMDB_READ_ACCESS_TOKEN?.trim();
const TMDB_API_BASE = "https://api.themoviedb.org/3";
const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";
const metadataCache = new Map<string, TmdbMetadata | null>();

function getHeaders(): Headers {
  const headers = new Headers({ Accept: "application/json" });

  if (TMDB_READ_ACCESS_TOKEN) {
    headers.set("Authorization", `Bearer ${TMDB_READ_ACCESS_TOKEN}`);
  }

  return headers;
}

function buildUrl(endpoint: TmdbSearchEndpoint, query: string) {
  const url = new URL(`${TMDB_API_BASE}/search/${endpoint}`);
  url.searchParams.set("query", query);
  url.searchParams.set("include_adult", "false");
  url.searchParams.set("language", "en-US");

  if (TMDB_API_KEY && !TMDB_READ_ACCESS_TOKEN) {
    url.searchParams.set("api_key", TMDB_API_KEY);
  }

  return url.toString();
}

function buildImageUrl(pathname: string | null | undefined, size: string) {
  if (!pathname) {
    return null;
  }

  return `${TMDB_IMAGE_BASE}/${size}${pathname}`;
}

function extractYear(value?: string) {
  if (!value) {
    return null;
  }

  const year = Number.parseInt(value.slice(0, 4), 10);
  return Number.isNaN(year) ? null : year;
}

function normalizeForComparison(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripReleaseNoise(value: string) {
  return value
    .replace(/\[[^\]]+\]/g, " ")
    .replace(/\([^)]+\)/g, " ")
    .replace(/\bS\d{1,2}E\d{1,2}\b/gi, " ")
    .replace(/\b\d{1,2}x\d{1,2}\b/gi, " ")
    .replace(/\bseason\s*\d+\b/gi, " ")
    .replace(/\bepisode\s*\d+\b/gi, " ")
    .replace(/\bpart\s*\d+\b/gi, " ")
    .replace(/\b\d{4}\b/g, " ")
    .replace(/\b\d{3,4}p\b/gi, " ")
    .replace(/\bWEB[-.\s]?DL\b/gi, " ")
    .replace(/\bWEB[-.\s]?Rip\b/gi, " ")
    .replace(/\bBluRay\b/gi, " ")
    .replace(/\bBDRip\b/gi, " ")
    .replace(/\bBRRip\b/gi, " ")
    .replace(/\bDVDRip\b/gi, " ")
    .replace(/\bHDRip\b/gi, " ")
    .replace(/\bREMUX\b/gi, " ")
    .replace(/\bx26[45]\b/gi, " ")
    .replace(/\bH\.?26[45]\b/gi, " ")
    .replace(/\bAAC[.\d]*\b/gi, " ")
    .replace(/\bDDP?[.\d]*\b/gi, " ")
    .replace(/\bTRUEHD\b/gi, " ")
    .replace(/\bDTS(?:-HD)?\b/gi, " ")
    .replace(/\bATMOS\b/gi, " ")
    .replace(/\bHEVC\b/gi, " ")
    .replace(/\b10bit\b/gi, " ")
    .replace(/\bPROPER\b/gi, " ")
    .replace(/\bREPACK\b/gi, " ")
    .replace(/\bINTERNAL\b/gi, " ")
    .replace(/\bEXTENDED\b/gi, " ")
    .replace(/\bUNRATED\b/gi, " ")
    .replace(/\bSUB(?:BED)?\b/gi, " ")
    .replace(/\bMULTI\b/gi, " ")
    .replace(/\bNF\b/gi, " ")
    .replace(/\bAMZN\b/gi, " ")
    .replace(/\bHMAX\b/gi, " ")
    .replace(/\bDSNP\b/gi, " ")
    .replace(/\bATVP\b/gi, " ")
    .replace(/\bRARBG\b/gi, " ")
    .replace(/\bYTS(?:MX)?\b/gi, " ")
    .replace(/\bCAFFEiNE\b/gi, " ")
    .replace(/\bLAMA\b/gi, " ")
    .replace(/\bDH\b/gi, " ")
    .replace(/\bx0r\b/gi, " ")
    .replace(/\bHAiRYPUSSY\b/gi, " ")
    .replace(/\bNO RAR\b/gi, " ")
    .replace(/[._[\]-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseQuery(fileName: string): ParsedQuery {
  const noExtension = fileName.replace(/\.[^/.]+$/, "");
  const yearMatch = noExtension.match(/\b(19|20)\d{2}\b/);
  const episodeMatch =
    noExtension.match(/(.+?)[._\s-]+S(\d{1,2})E(\d{1,2})\b/i) ||
    noExtension.match(/(.+?)[._\s-]+(\d{1,2})x(\d{1,2})\b/i);
  const seriesTitle = episodeMatch ? stripReleaseNoise(episodeMatch[1] || "") : null;
  const cleaned = stripReleaseNoise(noExtension);
  const candidates = Array.from(
    new Set([seriesTitle, cleaned, cleaned.split(/\s{2,}/)[0]]
      .filter((value): value is string => Boolean(value))
      .map((value) => value.trim())
      .filter((value) => value.length > 1)),
  );

  return {
    cleaned,
    year: yearMatch ? Number.parseInt(yearMatch[0], 10) : null,
    isEpisode: Boolean(episodeMatch),
    seriesTitle: seriesTitle || null,
    candidates,
  };
}

function inferMediaType(
  result: TmdbSearchResult,
  endpoint: TmdbSearchEndpoint,
): "movie" | "series" | null {
  if (result.media_type === "tv" || endpoint === "tv") {
    return "series";
  }
  if (result.media_type === "movie" || endpoint === "movie") {
    return "movie";
  }

  return null;
}

function mapResult(result: TmdbSearchResult, endpoint: TmdbSearchEndpoint): TmdbMetadata {
  return {
    title: result.title ?? result.name ?? null,
    description: result.overview ?? null,
    posterUrl: buildImageUrl(result.poster_path, "w342"),
    backdropUrl: buildImageUrl(result.backdrop_path, "w780"),
    releaseYear: extractYear(result.release_date ?? result.first_air_date),
    type: inferMediaType(result, endpoint),
  };
}

function scoreResult(
  result: TmdbSearchResult,
  endpoint: TmdbSearchEndpoint,
  query: ParsedQuery,
) {
  const resultTitle = normalizeForComparison(result.title ?? result.name ?? "");
  const expectedType = query.isEpisode ? "series" : "movie";
  let score = 0;

  for (const candidate of query.candidates) {
    const normalizedCandidate = normalizeForComparison(candidate);
    if (!normalizedCandidate) {
      continue;
    }

    if (resultTitle === normalizedCandidate) {
      score += 120;
    } else if (resultTitle.startsWith(normalizedCandidate)) {
      score += 90;
    } else if (resultTitle.includes(normalizedCandidate)) {
      score += 65;
    }
  }

  const resultType = inferMediaType(result, endpoint);
  if (resultType === expectedType) {
    score += 25;
  }

  const resultYear = extractYear(result.release_date ?? result.first_air_date);
  if (query.year && resultYear) {
    const delta = Math.abs(query.year - resultYear);
    score += delta === 0 ? 15 : Math.max(0, 10 - delta);
  }

  if (result.poster_path) {
    score += 5;
  }

  return score;
}

async function searchTmdb(endpoint: TmdbSearchEndpoint, query: string) {
  const response = await fetch(buildUrl(endpoint, query), {
    headers: getHeaders(),
    next: { revalidate: 86400 },
  });

  if (!response.ok) {
    return [];
  }

  const data = (await response.json()) as TmdbSearchResponse;
  return data.results || [];
}

function isConfigured() {
  return Boolean(TMDB_API_KEY || TMDB_READ_ACCESS_TOKEN);
}

export async function fetchTmdbMetadata(fileName: string) {
  if (!isConfigured()) {
    return null;
  }

  const parsed = parseQuery(fileName);
  if (!parsed.cleaned) {
    return null;
  }

  const cacheKey = `${parsed.isEpisode ? "episode" : "media"}:${parsed.candidates.join("|")}`;
  if (metadataCache.has(cacheKey)) {
    return metadataCache.get(cacheKey) ?? null;
  }

  const searchPlan: Array<{ endpoint: TmdbSearchEndpoint; query: string }> = parsed.isEpisode
    ? [
        ...(parsed.seriesTitle ? [{ endpoint: "tv" as const, query: parsed.seriesTitle }] : []),
        ...(parsed.seriesTitle ? [{ endpoint: "multi" as const, query: parsed.seriesTitle }] : []),
        { endpoint: "multi", query: parsed.cleaned },
      ]
    : [
        { endpoint: "movie", query: parsed.cleaned },
        { endpoint: "multi", query: parsed.cleaned },
      ];

  try {
    let bestResult: { result: TmdbSearchResult; endpoint: TmdbSearchEndpoint; score: number } | null =
      null;

    for (const step of searchPlan) {
      const results = await searchTmdb(step.endpoint, step.query);
      for (const result of results) {
        const score = scoreResult(result, step.endpoint, parsed);
        if (!bestResult || score > bestResult.score) {
          bestResult = { result, endpoint: step.endpoint, score };
        }
      }

      if (bestResult && bestResult.score >= 120) {
        break;
      }
    }

    const metadata = bestResult ? mapResult(bestResult.result, bestResult.endpoint) : null;
    metadataCache.set(cacheKey, metadata);
    return metadata;
  } catch {
    metadataCache.set(cacheKey, null);
    return null;
  }
}
