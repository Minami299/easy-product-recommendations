import prisma from "../db.server";

const messageFields = { id: true, sender: true, body: true, createdAt: true };
const recentVisitorLimit = 8;

export const chatHeaders = { "Cache-Control": "private, no-store" };

export function isChatId(value) {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
      value,
    )
  );
}

export function readMessage(body, clientId) {
  if (typeof body !== "string" || !isChatId(clientId)) return null;
  const text = body.trim();
  return text.length > 0 && text.length <= 500
    ? { body: text, clientId }
    : null;
}

export async function readMessages(threadId) {
  // shortcut: Load the latest 100 messages until older history needs pagination.
  const messages = await prisma.chatMessage.findMany({
    where: { threadId },
    orderBy: { id: "desc" },
    take: 100,
    select: messageFields,
  });
  return messages.reverse();
}

export async function readVisitorMessages(shop, visitorKey) {
  const thread = await prisma.chatThread.findUnique({
    where: { shop_visitorKey: { shop, visitorKey } },
    select: { id: true },
  });
  return thread ? readMessages(thread.id) : [];
}

async function appendMessage(tx, threadId, sender, message) {
  const saved = await tx.chatMessage.upsert({
    where: {
      threadId_sender_clientId: {
        threadId,
        sender,
        clientId: message.clientId,
      },
    },
    create: { threadId, sender, ...message },
    update: {},
    select: { createdAt: true },
  });
  await tx.chatThread.updateMany({
    where: { id: threadId, lastMessageAt: { lt: saved.createdAt } },
    data: { lastMessageAt: saved.createdAt },
  });
}

export async function sendVisitorMessage(shop, visitorKey, message) {
  return prisma.$transaction(async (tx) => {
    const threadKey = { shop_visitorKey: { shop, visitorKey } };
    const thread = await tx.chatThread.findUnique({
      where: threadKey,
      select: { id: true },
    });
    const recent = {
      sender: "visitor",
      createdAt: { gte: new Date(Date.now() - 60_000) },
    };

    if (thread) {
      const sent = await tx.chatMessage.findUnique({
        where: {
          threadId_sender_clientId: {
            threadId: thread.id,
            sender: "visitor",
            clientId: message.clientId,
          },
        },
        select: { id: true },
      });
      if (sent) return true;
      if (
        (await tx.chatMessage.count({
          where: { ...recent, threadId: thread.id },
          take: recentVisitorLimit,
        })) >= recentVisitorLimit
      )
        return false;
    }
    if (
      (await tx.chatMessage.count({
        where: { ...recent, thread: { shop } },
        take: 120,
      })) >= 120
    )
      return false;

    const conversation =
      thread ??
      (await tx.chatThread.upsert({
        where: threadKey,
        create: { shop, visitorKey },
        update: {},
        select: { id: true },
      }));
    await appendMessage(tx, conversation.id, "visitor", message);
    return true;
  });
}

export async function sendShopMessage(shop, threadId, message) {
  return prisma.$transaction(async (tx) => {
    const thread = await tx.chatThread.findFirst({
      where: { id: threadId, shop },
      select: { id: true },
    });
    if (!thread) return false;
    await appendMessage(tx, thread.id, "shop", message);
    return true;
  });
}

export async function readInbox(shop, selectedId) {
  // shortcut: Show the latest 50 conversations until the inbox needs pagination.
  const threads = await prisma.chatThread.findMany({
    where: { shop },
    orderBy: [{ lastMessageAt: "desc" }, { id: "desc" }],
    take: 50,
    select: {
      id: true,
      lastMessageAt: true,
      messages: {
        take: 1,
        orderBy: { id: "desc" },
        select: { body: true, sender: true },
      },
    },
  });
  const active = selectedId
    ? await prisma.chatThread.findFirst({
        where: { id: selectedId, shop },
        select: { id: true },
      })
    : null;
  return {
    threads,
    activeId: active?.id ?? null,
    messages: active ? await readMessages(active.id) : [],
  };
}
