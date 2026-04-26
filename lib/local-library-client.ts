import type { Media } from "@/lib/types";

interface LocalLibraryResponse {
  root: string;
  maxDepth: number;
  media: Media[];
}

export async function fetchLocalLibrary() {
  const response = await fetch("/api/library", { cache: "no-store" });
  if (!response.ok) {
    throw new Error("No se pudo cargar la videoteca local.");
  }

  return (await response.json()) as LocalLibraryResponse;
}

export async function fetchLocalMedia(mediaId: string) {
  const response = await fetch(`/api/library/${mediaId}`, { cache: "no-store" });
  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error("No se pudo cargar el video local.");
  }

  return (await response.json()) as Media;
}
