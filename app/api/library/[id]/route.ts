import { NextResponse } from "next/server";
import { findLocalMediaById } from "@/lib/local-library";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const media = await findLocalMediaById(id);

  if (!media) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }

  return NextResponse.json(media);
}
