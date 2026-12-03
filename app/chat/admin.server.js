import { data } from "react-router";
import { authenticate } from "../shopify.server";
import {
  chatHeaders,
  readInbox,
  readMessage,
  sendShopMessage,
} from "./chat.server";

function threadId(value) {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id <= 2147483647 ? id : null;
}

export async function loadInbox({ request }) {
  const { session } = await authenticate.admin(request);
  const selectedId = threadId(new URL(request.url).searchParams.get("thread"));
  return data(await readInbox(session.shop, selectedId), {
    headers: chatHeaders,
  });
}

export async function replyToVisitor({ request }) {
  const { session } = await authenticate.admin(request);
  const form = await request.formData().catch(() => null);
  const id = threadId(form?.get("threadId"));
  const message = readMessage(form?.get("body"), form?.get("clientId"));
  if (!id || !message) {
    return data(
      { error: "Nhập nội dung tin nhắn tối đa 500 ký tự." },
      { status: 400 },
    );
  }
  try {
    if (!(await sendShopMessage(session.shop, id, message))) {
      return data(
        { error: "Không tìm thấy cuộc trò chuyện." },
        { status: 404 },
      );
    }
    return { clientId: message.clientId };
  } catch {
    return data(
      { error: "Chưa xác nhận gửi thành công. Hãy thử lại." },
      { status: 503 },
    );
  }
}
