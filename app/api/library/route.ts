import { NextResponse } from "next/server";
import { getLocalLibraryConfig, scanLocalLibrary } from "@/lib/local-library";

export async function GET() {
  const media = await scanLocalLibrary();
  const config = getLocalLibraryConfig();

  return NextResponse.json({
    root: config.displayDir,
    maxDepth: config.maxDepth,
    media,
  });
}
