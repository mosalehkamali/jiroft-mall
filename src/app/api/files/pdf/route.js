import mongoose from "mongoose";
import { resolveAdminContext } from "@/lib/adminContext";
import TicketMessage from "base/models/TicketMessage";
import Ticket from "base/models/Ticket";
import connectToDB from "base/configs/db";
import { serveMedia } from "@/lib/mediaStorage";

export const runtime = "nodejs";

export async function GET(request) {
  const url = new URL(request.url).searchParams.get("url");
  const match = /^\/api\/media\/([a-f0-9]{24}\.pdf)$/.exec(url);
  if (!match) return new Response(null, { status: 400 });
  const ctx = await resolveAdminContext();
  if (!ctx || ctx.user.isBanned) return new Response(null, { status: 401 });
  const { connection } = await connectToDB();
  if (!(ctx.isAdmin && (ctx.isFullAccess || ctx.can("tickets.view")))) {
    const tickets = await TicketMessage.distinct("ticket", { "attachments.url": url, senderRole: "admin" });
    const received = tickets.length && await Ticket.exists({ _id: { $in: tickets }, user: ctx.user._id });
    const uploaded = await connection.db.collection("media.files").findOne({
      _id: new mongoose.Types.ObjectId(match[1].split(".")[0]), "metadata.uploader": ctx.userId,
    });
    if (!received && !uploaded) return new Response(null, { status: 403 });
  }
  return serveMedia(connection.db, request, match[1], true);
}
