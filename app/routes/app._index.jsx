import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }) => {
  await authenticate.admin(request);
  return null;
};

export default function Home() {
  return (
    <s-page heading="Easy Recommendation app">
      <s-section>
        <s-paragraph>
          View product recommendations for your Shopify store and find app
          pricing details.
        </s-paragraph>
        <s-unordered-list>
          <s-list-item>
            <s-link href="/app/recommendations">Recommendations</s-link>
          </s-list-item>
          <s-list-item>
            <s-link href="/app/pricing">Pricing</s-link>
          </s-list-item>
        </s-unordered-list>
      </s-section>
    </s-page>
  );
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
