import { env } from "node:process";
import { useFetcher, useLoaderData } from "react-router";
import { loadAdvertisingVideo } from "../advertising-video.server";
import { authenticate } from "../shopify.server";
import { getThemeEditorLinks } from "../theme-editor-links.server";

export { saveAdvertisingVideo as action } from "../advertising-video.server";

export async function loader({ request }) {
  const { admin, session } = await authenticate.admin(request);
  const video = await loadAdvertisingVideo(admin);
  return {
    ...video,
    themeEditorLinks: getThemeEditorLinks(session.shop, env.SHOPIFY_API_KEY),
  };
}

export default function Recommendations() {
  const { videoUrl, error, themeEditorLinks } = useLoaderData();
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
      <s-section heading="Thiết lập trên cửa hàng">
        <s-paragraph>
          Chọn tiện ích để xem trước trong trình chỉnh sửa theme, sau đó bấm Lưu
          để áp dụng.
        </s-paragraph>
        {themeEditorLinks.map(({ heading, links }) => (
          <s-section key={heading} heading={heading}>
            <s-unordered-list>
              {links.map(({ label, href }) => (
                <s-list-item key={label}>
                  <s-link href={href} target="_blank">
                    {label}
                  </s-link>
                </s-list-item>
              ))}
            </s-unordered-list>
          </s-section>
        ))}
      </s-section>
    </s-page>
  );
}
