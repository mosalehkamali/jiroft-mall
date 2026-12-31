import connectToDB from "base/configs/db";
import { serveMedia } from "@/lib/mediaStorage";

export const runtime = "nodejs";

export async function GET(request, { params }) {
  const { name } = await params;
  const { connection } = await connectToDB();
  return serveMedia(connection.db, request, name);
}

export const HEAD = GET;
