import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import {
  convertSrtToVtt,
  decodeSubtitleBuffer,
  getLocalSubtitleFileByIds,
  getSubtitleContentType,
} from "@/lib/local-library";

interface RouteContext {
  params: Promise<{ id: string; trackId: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { id, trackId } = await context.params;
  const filePath = await getLocalSubtitleFileByIds(id, trackId);

  if (!filePath) {
    return new NextResponse("Subtitulo no encontrado.", { status: 404 });
  }

  const contentType = getSubtitleContentType(filePath);
  const rawContent = await fs.readFile(filePath);
  const content = decodeSubtitleBuffer(rawContent);

  return new NextResponse(
    contentType === "application/x-subrip" ? convertSrtToVtt(content) : content,
    {
      status: 200,
      headers: {
        "Content-Type": "text/vtt; charset=utf-8",
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}
