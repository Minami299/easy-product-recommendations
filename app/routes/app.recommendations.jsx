import { useFetcher, useLoaderData } from "react-router";

export {
  loadAdvertisingVideo as loader,
  saveAdvertisingVideo as action,
} from "../advertising-video.server";

export default function Recommendations() {
  const { videoUrl, error } = useLoaderData();
  const fetcher = useFetcher();
  const saving = fetcher.state !== "idle";

  return (
    <s-page heading="Recommendations">
      <s-section heading="Video quảng cáo">
        {error ? (
          <s-banner tone="critical">{error}</s-banner>
        ) : (
          <fetcher.Form method="post" key={videoUrl}>
            <s-stack gap="base">
              {fetcher.data?.error && (
                <s-banner tone="critical">{fetcher.data.error}</s-banner>
              )}
              {fetcher.data?.message && !saving && (
                <s-banner tone="success">{fetcher.data.message}</s-banner>
              )}
              <s-url-field
                label="Link video quảng cáo"
                name="videoUrl"
                value={videoUrl}
                details="Dùng link YouTube, Vimeo hoặc link HTTPS trực tiếp đến tệp MP4, WebM, OGG. Để trống rồi lưu để gỡ link."
              />
              <s-button
                type="submit"
                variant="primary"
                loading={saving || undefined}
                disabled={saving || undefined}
              >
                Lưu link video
              </s-button>
            </s-stack>
          </fetcher.Form>
        )}
      </s-section>
    </s-page>
  );
}
