/**
 * tests/productQuestion.test.mjs
 *
 * «سوالی دارید؟» صفحه‌ی محصول → تیکت؛ با mongo واقعی و اسکیمای واقعیِ Ticket.
 * اجرا: npm test -- productQuestion
 */

import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

register("./aliasHooks.mjs", import.meta.url);

const { default: Ticket } = await import("../models/Ticket.js");
const { default: TicketMessage } = await import("../models/TicketMessage.js");
const { default: Product } = await import("../models/Product.js");
const { default: Notification } = await import("../models/Notification.js");
const { default: User } = await import("../models/User.js");
const { createProductQuestionTicket, QUESTION_LIMIT_PER_HOUR } = await import(
  "../services/productQuestion.service.js"
);
const { sanitizeSourcePath, validateProductQuestion } = await import("../src/lib/productQuestion.mjs");

const oid = () => new mongoose.Types.ObjectId();
let mongod;
let productId;

before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri(), { dbName: "product-question-test" });
}, { timeout: 180000 });

after(async () => {
  await mongoose.disconnect();
  await mongod?.stop();
});

beforeEach(async () => {
  await Promise.all([Ticket.deleteMany({}), TicketMessage.deleteMany({}), Notification.deleteMany({})]);
  // insertOne: فقط name لازم است؛ اعتبارسنجیِ کاملِ محصول موضوع این تست نیست
  productId = oid();
  await Product.collection.insertOne({ _id: productId, name: "راکت تنیس", sku: String(productId) });
});

const guestInput = (extra = {}) => ({
  productId: String(productId),
  fullName: "  علی   رضایی ",
  phone: "۰۹۱۲۳۴۵۶۷۸۹",
  question: "این راکت برای مبتدی مناسب است؟",
  sourceUrl: "/tennis/racket/%D8%B1%D8%A7%DA%A9%D8%AA",
  ...extra,
});

test("a guest question becomes a ticket with contact, message, source link and admin notification", async () => {
  const { ticketId } = await createProductQuestionTicket(guestInput());
  const ticket = await Ticket.findById(ticketId).lean();
  assert.equal(ticket.user, undefined);
  assert.deepEqual(ticket.guest, { name: "علی رضایی", phone: "09123456789" });
  assert.equal(ticket.sourceUrl, "/tennis/racket/%D8%B1%D8%A7%DA%A9%D8%AA");
  assert.equal(ticket.status, "open");
  assert.match(ticket.subject, /راکت تنیس/);

  const messages = await TicketMessage.find({ ticket: ticketId }).lean();
  assert.equal(messages.length, 1);
  assert.equal(messages[0].senderRole, "user");
  assert.equal(messages[0].sender, null);
  assert.equal(messages[0].body, "این راکت برای مبتدی مناسب است؟");

  assert.equal(await Notification.countDocuments({ ticket: ticketId }), 1);
});

test("a valid token for a user that no longer exists is treated as a guest", async () => {
  await assert.rejects(
    createProductQuestionTicket({ userId: String(oid()), productId: String(productId), question: "سوال من این است" }),
    (e) => e.status === 400 && e.extra.guestRequired === true,
  );
  const { ticketId } = await createProductQuestionTicket(guestInput({ userId: String(oid()) }));
  const ticket = await Ticket.findById(ticketId).lean();
  assert.equal(ticket.user, undefined);
  assert.equal(ticket.guest.phone, "09123456789");
});

test("a logged-in question belongs to the account and needs no name or phone", async () => {
  const userId = oid();
  await User.collection.insertOne({ _id: userId, name: "سارا" });
  const { ticketId } = await createProductQuestionTicket({
    userId: String(userId), productId: String(productId), question: "موجودی سایز ۲ کی می‌آید؟",
  });
  const ticket = await Ticket.findById(ticketId).lean();
  assert.equal(String(ticket.user), String(userId));
  assert.equal(ticket.guest, undefined);
  const [message] = await TicketMessage.find({ ticket: ticketId }).lean();
  assert.equal(String(message.sender), String(userId));
});

test("a guest without name/phone is refused with field errors and guestRequired", async () => {
  await assert.rejects(
    createProductQuestionTicket(guestInput({ fullName: "", phone: "0912" })),
    (error) => error.status === 400 && error.extra.guestRequired === true
      && Boolean(error.extra.fieldErrors.fullName) && Boolean(error.extra.fieldErrors.phone),
  );
  assert.equal(await Ticket.countDocuments({}), 0);
});

test("unknown or malformed product is refused", async () => {
  for (const bad of [String(oid()), "not-an-id", undefined]) {
    await assert.rejects(createProductQuestionTicket(guestInput({ productId: bad })), (e) => e.status === 400);
  }
  assert.equal(await Ticket.countDocuments({}), 0);
});

test("an external source link is never stored", async () => {
  const { ticketId } = await createProductQuestionTicket(guestInput({ sourceUrl: "https://evil.example/x" }));
  assert.equal((await Ticket.findById(ticketId).lean()).sourceUrl, "");
  for (const bad of ["//evil.example", "/\\evil.example", "javascript:alert(1)", '/a"><script>', 42, null]) {
    assert.equal(sanitizeSourcePath(bad), "");
  }
  assert.equal(sanitizeSourcePath("/p?x=1"), "/p?x=1");
});

test("one phone is capped per hour", async () => {
  for (let i = 0; i < QUESTION_LIMIT_PER_HOUR; i++) await createProductQuestionTicket(guestInput());
  await assert.rejects(createProductQuestionTicket(guestInput()), (e) => e.status === 429);
  // شماره‌ی دیگر محدود نمی‌شود
  await createProductQuestionTicket(guestInput({ phone: "09350000000" }));
});

test("schema: a ticket needs a user or a guest; an admin message needs a sender", async () => {
  const base = { subject: "x", department: "consultation" };
  assert.ok(new Ticket(base).validateSync()?.errors.user);
  assert.equal(new Ticket({ ...base, guest: { name: "علی", phone: "09123456789" } }).validateSync(), undefined);
  assert.ok(new Ticket({ ...base, guest: { name: "علی", phone: "123" } }).validateSync());
  assert.ok(new TicketMessage({ ticket: oid(), senderRole: "admin", body: "x" }).validateSync()?.errors.sender);
  assert.equal(new TicketMessage({ ticket: oid(), senderRole: "user", body: "x" }).validateSync(), undefined);
});

test("validation is shared: logged-in users only need the question", () => {
  assert.deepEqual(validateProductQuestion({ question: "سلام، سوال دارم" }, { guest: false }).errors, {});
  assert.ok(validateProductQuestion({ question: "کم" }, { guest: false }).errors.question);
});
