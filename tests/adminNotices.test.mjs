// Every event the shop owner must hear about: one panel notification and one
// email to ADMIN_EMAIL. Real mongo, fake mail transport (nothing is sent).
import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import mongoose from "mongoose";
import nodemailer from "nodemailer";
import { MongoMemoryServer } from "mongodb-memory-server";

register("./aliasHooks.mjs", import.meta.url);
Object.assign(process.env, { EMAIL_HOST: "smtp.test", EMAIL_USER: "shop@test", ADMIN_EMAIL: "owner@test" });

let sent = [];
let fail = () => false;
nodemailer.createTransport = () => ({
  sendMail: async (mail) => {
    if (fail(mail)) throw new Error("rejected");
    await new Promise((r) => setTimeout(r, 20));
    sent.push(mail);
  },
});

const { default: Notification } = await import("../models/Notification.js");
const svc = await import("../services/notificationService.js");
const { sendOrderConfirmationEmail } = await import("../src/lib/emailService.js");
const oid = () => new mongoose.Types.ObjectId();
const order = () => ({ _id: oid(), user: oid(), trackingCode: "T1", totalPrice: 5000, items: [], address: { snapshot: { fullName: "علی", phone: "0912" } } });

let mongod;
before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
}, { timeout: 180000 });
after(async () => {
  await mongoose.disconnect();
  await mongod?.stop();
});
beforeEach(async () => {
  sent = [];
  fail = () => false;
  await Notification.deleteMany({});
});

test("an unpaid gateway order is announced at once, and only once", async () => {
  const o = order();
  await svc.notifyNewOrder(o, { awaitingPayment: true });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "owner@test");
  assert.match(sent[0].subject, /در انتظار پرداخت.*T1/);
  // paid later: confirmOrderPaid announces it again; the invoice email is separate
  await svc.notifyNewOrder(o);
  assert.equal(await Notification.countDocuments({ type: "new_order" }), 1);
  assert.equal(sent.length, 1);
});

test("new user, ticket, ticket reply and comment: notification + email, user text escaped", async () => {
  await svc.notifyNewUser({ _id: oid(), name: "سارا", lastName: "احمدی", phone: "0913" });
  const ticket = { _id: oid(), subject: "سوال", guest: { name: "<b>x</b>", phone: "0914" } };
  await svc.notifyNewTicket(ticket, { body: "<script>alert(1)</script>" });
  await svc.notifyNewTicket(ticket, { reply: true, body: "ممنون" });
  await svc.notifyNewComment({ _id: oid(), user: oid(), text: "عالی بود" }, { productName: "کفش" });
  assert.deepEqual((await Notification.find().sort({ createdAt: 1 }).lean()).map((n) => n.type), ["new_user", "new_ticket", "new_ticket", "new_comment"]);
  assert.equal(sent.length, 4);
  assert.ok(sent.every((m) => m.to === "owner@test"));
  assert.match(sent[0].html, /سارا احمدی/);
  assert.doesNotMatch(sent[1].html, /<script>|<b>x/);
  assert.match(sent[3].html, /عالی بود/);
});

test("mail trouble never breaks the event, and a bad customer address does not lose the owner's copy", async () => {
  fail = () => true;
  await svc.notifyNewUser({ _id: oid(), name: "x" });
  assert.equal(await Notification.countDocuments({ type: "new_user" }), 1);
  fail = (m) => m.to === "bad@test";
  await sendOrderConfirmationEmail(order(), "bad@test");
  assert.deepEqual(sent.map((m) => m.to), ["owner@test"]);
});
