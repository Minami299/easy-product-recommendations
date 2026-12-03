import { useEffect, useRef } from "react";
import {
  useFetcher,
  useLoaderData,
  useRevalidator,
  useSearchParams,
} from "react-router";
import styles from "../chat/messages.module.css";

export {
  loadInbox as loader,
  replyToVisitor as action,
} from "../chat/admin.server";

export default function Messages() {
  const { threads, activeId, messages } = useLoaderData();
  const [params, setSearchParams] = useSearchParams();
  const fetcher = useFetcher();
  const { revalidate } = useRevalidator();
  const formRef = useRef(null);
  const logRef = useRef(null);
  const pending = useRef(null);
  const sending = fetcher.state !== "idle";
  const latestMessageId = messages.at(-1)?.id;

  useEffect(() => {
    if (sending) return;
    const refresh = () => {
      if (!document.hidden) revalidate();
    };
    const timer = window.setInterval(refresh, 5000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [revalidate, sending]);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [activeId, latestMessageId]);

  useEffect(() => {
    if (
      sending ||
      !pending.current ||
      fetcher.data?.clientId !== pending.current.id
    )
      return;
    if (activeId === pending.current.threadId) formRef.current?.reset();
    pending.current = null;
  }, [activeId, fetcher.data, sending]);

  function chooseThread(id) {
    if (id === activeId || sending) return;
    fetcher.reset();
    pending.current = null;
    const next = new URLSearchParams(params);
    next.set("thread", String(id));
    setSearchParams(next, { preventScrollReset: true });
  }

  function sendReply(event) {
    event.preventDefault();
    if (!activeId || sending) return;
    const form = new FormData(event.currentTarget);
    const body = form.get("body");
    const previous = pending.current;
    const id =
      previous?.threadId === activeId && previous.body === body
        ? previous.id
        : crypto.randomUUID();
    pending.current = { id, threadId: activeId, body };
    form.set("clientId", id);
    fetcher.submit(form, { method: "post" });
  }

  return (
    <s-page heading="Tin nhắn">
      <s-section heading={activeId ? `Khách #${activeId}` : "Cuộc trò chuyện"}>
        {activeId ? (
          <s-stack gap="base">
            <div
              className={styles.log}
              role="log"
              aria-label="Lịch sử trò chuyện"
              ref={logRef}
            >
              {messages.map((message) => (
                <div
                  className={styles.message}
                  data-sender={message.sender}
                  key={message.id}
                >
                  <strong>
                    {message.sender === "shop" ? "Cửa hàng" : "Khách"}
                  </strong>
                  <div>{message.body}</div>
                </div>
              ))}
            </div>
            {fetcher.data?.error && (
              <s-banner tone="critical">{fetcher.data.error}</s-banner>
            )}
            <fetcher.Form
              key={activeId}
              method="post"
              ref={formRef}
              onSubmit={sendReply}
            >
              <input type="hidden" name="threadId" value={activeId} />
              <s-stack gap="small">
                <s-text-area
                  name="body"
                  label="Trả lời khách"
                  maxLength={500}
                  rows={3}
                  required
                  disabled={sending || undefined}
                />
                <s-button
                  type="submit"
                  variant="primary"
                  loading={sending || undefined}
                  disabled={sending || undefined}
                >
                  Gửi trả lời
                </s-button>
              </s-stack>
            </fetcher.Form>
          </s-stack>
        ) : (
          <s-paragraph>
            {threads.length
              ? "Chọn một cuộc trò chuyện trong Hộp thư."
              : "Chưa có cuộc trò chuyện để hiển thị."}
          </s-paragraph>
        )}
      </s-section>
      <s-section slot="aside" heading="Hộp thư">
        {threads.length ? (
          <ul className={styles.threads} aria-label="Các cuộc trò chuyện">
            {threads.map((thread) => (
              <li key={thread.id}>
                <button
                  className={styles.thread}
                  type="button"
                  aria-current={thread.id === activeId ? "true" : undefined}
                  disabled={sending}
                  onClick={() => chooseThread(thread.id)}
                >
                  <strong>Khách #{thread.id}</strong>
                  <span>{thread.messages[0]?.body}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <s-paragraph>
            Cuộc trò chuyện sẽ hiện khi có khách gửi tin.
          </s-paragraph>
        )}
      </s-section>
    </s-page>
  );
}
