import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import {
  getContentType,
  getPlaybackInfo,
  getLocalMediaFileById,
  openTranscodeStream,
  openFileStream,
} from "@/lib/local-library";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const filePath = await getLocalMediaFileById(id);
  const searchParams = new URL(request.url).searchParams;
  const selectedAudioId = searchParams.get("audio");

  if (!filePath) {
    return new NextResponse("Video no encontrado.", { status: 404 });
  }

  const stat = await fs.stat(filePath);
  const totalSize = stat.size;
  const range = request.headers.get("range");
  const contentType = getContentType(filePath);
  const playbackInfo = await getPlaybackInfo(filePath);
  const selectedAudioTrack =
    playbackInfo.audioTracks.find((track) => track.id === selectedAudioId) ||
    playbackInfo.audioTracks.find((track) => track.is_default) ||
    playbackInfo.audioTracks[0] ||
    null;
  const requiresTranscoding =
    playbackInfo.mode === "transcode" ||
    (selectedAudioTrack !== null && !selectedAudioTrack.is_default);

  if (requiresTranscoding) {
    const stream = await openTranscodeStream(filePath, {
      audioStreamIndex: selectedAudioTrack?.stream_index ?? null,
      signal: request.signal,
    });
    return new NextResponse(stream, {
      status: 200,
      headers: {
        "Content-Type": "video/mp4",
        "Cache-Control": "no-store",
        "X-MediaFlix-Playback": "transcode",
      },
    });
  }

  if (!range) {
    const stream = await openFileStream(filePath, 0, totalSize - 1);
    return new NextResponse(stream, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(totalSize),
        "Accept-Ranges": "bytes",
        "X-MediaFlix-Playback": "direct",
      },
    });
  }

  const [startText, endText] = range.replace("bytes=", "").split("-");
  const start = Number.parseInt(startText, 10);
  const end = endText ? Number.parseInt(endText, 10) : totalSize - 1;

  if (Number.isNaN(start) || Number.isNaN(end) || start > end || end >= totalSize) {
    return new NextResponse("Range no válido.", {
      status: 416,
      headers: {
        "Content-Range": `bytes */${totalSize}`,
      },
    });
  }

  const stream = await openFileStream(filePath, start, end);

  return new NextResponse(stream, {
    status: 206,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(end - start + 1),
      "Content-Range": `bytes ${start}-${end}/${totalSize}`,
      "Accept-Ranges": "bytes",
      "X-MediaFlix-Playback": "direct",
    },
  });
}
