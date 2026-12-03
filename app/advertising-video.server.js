import { data } from "react-router";
import { authenticate } from "./shopify.server";

const metafieldKey = { namespace: "recommendations", key: "advertising_video" };

function readVideoLink(value) {
  if (value.length > 2048) return null;

  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password) return null;

  const hostname = url.hostname.replace(/^www\./, "");
  let playbackUrl;
  if (
    hostname === "youtu.be" ||
    hostname === "youtube.com" ||
    hostname === "m.youtube.com" ||
    hostname === "youtube-nocookie.com"
  ) {
    const id =
      hostname === "youtu.be"
        ? url.pathname.slice(1)
        : url.pathname === "/watch"
          ? url.searchParams.get("v")
          : url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)\/?$/)?.[1];
    if (!id || !/^[\w-]{11}$/.test(id)) return null;
    playbackUrl = `https://www.youtube-nocookie.com/embed/${id}`;
  } else if (hostname === "vimeo.com" || hostname === "player.vimeo.com") {
    const match = url.pathname.match(
      /^\/(?:video\/)?(\d+)(?:\/([a-zA-Z0-9]+))?\/?$/,
    );
    if (!match) return null;
    const player = new URL(`https://player.vimeo.com/video/${match[1]}`);
    const hash = match[2] || url.searchParams.get("h");
    if (hash && /^[a-zA-Z0-9]+$/.test(hash)) player.searchParams.set("h", hash);
    playbackUrl = player.href;
  } else if (/\.(mp4|webm|ogv|ogg)$/i.test(url.pathname)) {
    return { url: url.href, playbackUrl: url.href, kind: "file" };
  } else {
    return null;
  }

  return { url: url.href, playbackUrl, kind: "embed" };
}

async function getInstallation(admin) {
  const response = await admin.graphql(
    `#graphql
    query AdvertisingVideo($namespace: String!, $key: String!) {
      currentAppInstallation {
        id
        metafield(namespace: $namespace, key: $key) { jsonValue }
      }
    }`,
    { variables: metafieldKey },
  );
  const result = await response.json();
  const installation = result.data?.currentAppInstallation;
  if (!response.ok || result.errors?.length || !installation?.id) {
    throw new Error("Could not load the app installation.");
  }
  return installation;
}

export async function loadAdvertisingVideo({ request }) {
  const { admin } = await authenticate.admin(request);
  try {
    const installation = await getInstallation(admin);
    return { videoUrl: installation.metafield?.jsonValue?.url ?? "" };
  } catch (error) {
    if (error instanceof Response) throw error;
    return { error: "Không tải được link video đang lưu. Hãy tải lại trang." };
  }
}

export async function saveAdvertisingVideo({ request }) {
  const { admin } = await authenticate.admin(request);
  const form = await request.formData().catch(() => null);
  const input = form?.get("videoUrl");
  if (typeof input !== "string") {
    return data(
      { error: "Không đọc được trường link video." },
      { status: 400 },
    );
  }

  const url = input.trim();
  const video = url ? readVideoLink(url) : {};
  if (!video) {
    return data(
      { error: "Nhập link HTTPS của YouTube, Vimeo hoặc tệp MP4, WebM, OGG." },
      { status: 400 },
    );
  }

  try {
    const installation = await getInstallation(admin);
    const response = await admin.graphql(
      `#graphql
      mutation SaveAdvertisingVideo($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields { id }
          userErrors { message }
        }
      }`,
      {
        variables: {
          metafields: [
            {
              ...metafieldKey,
              ownerId: installation.id,
              type: "json",
              value: JSON.stringify(video),
            },
          ],
        },
      },
    );
    const result = await response.json();
    const payload = result.data?.metafieldsSet;
    if (payload?.userErrors?.length) {
      return data(
        { error: payload.userErrors.map(({ message }) => message).join(" ") },
        { status: 422 },
      );
    }
    if (
      !response.ok ||
      result.errors?.length ||
      !payload?.metafields?.[0]?.id
    ) {
      throw new Error("Shopify did not confirm the video link.");
    }
    return {
      message: url
        ? "Đã lưu link video quảng cáo."
        : "Đã gỡ link video quảng cáo.",
    };
  } catch (error) {
    if (error instanceof Response) throw error;
    return data(
      { error: "Chưa xác nhận được việc lưu link. Hãy thử lại." },
      { status: 502 },
    );
  }
}
