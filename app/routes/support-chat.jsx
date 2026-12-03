import { createHash } from "node:crypto";
import { authenticate } from "../shopify.server";
import {
  chatHeaders,
  isChatId,
  readMessage,
  readVisitorMessages,
  sendVisitorMessage,
} from "../chat/chat.server";

function reply(value, status = 200) {
  return Response.json(value, { status, headers: chatHeaders });
}

async function readPayload(request) {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return null;
  let bytes = 0;
  const body = request.body?.pipeThrough(
    new TransformStream({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        if (bytes > 4096)
          controller.error(new Error("Chat request too large."));
        else controller.enqueue(chunk);
      },
    }),
  );
  return new Response(body).json().catch(() => null);
}

export async function action({ request }) {
  const { session } = await authenticate.public.appProxy(request);
  if (!session) return reply({ error: "Cửa hàng chưa kết nối chat." }, 404);
  if (request.method !== "POST")
    return reply({ error: "Yêu cầu không hợp lệ." }, 405);

  const payload = await readPayload(request);
  if (!isChatId(payload?.visitorId))
    return reply({ error: "Phiên chat không hợp lệ." }, 400);
  const visitorKey = createHash("sha256")
    .update(payload.visitorId)
    .digest("hex");

  if (payload.intent === "read") {
    return reply({
      messages: await readVisitorMessages(session.shop, visitorKey),
    });
  }
  if (payload.intent !== "send")
    return reply({ error: "Yêu cầu không hợp lệ." }, 400);
  const message = readMessage(payload.body, payload.clientId);
  if (!message)
    return reply({ error: "Nhập nội dung tin nhắn tối đa 500 ký tự." }, 400);

  const sent = await sendVisitorMessage(session.shop, visitorKey, message);
  if (!sent)
    return reply(
      { error: "Bạn gửi quá nhanh. Hãy thử lại sau một phút." },
      429,
    );
  return reply({
    messages: await readVisitorMessages(session.shop, visitorKey),
  });
}
