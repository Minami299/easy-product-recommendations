import { boundary } from "@shopify/shopify-app-react-router/server";
import { useLoaderData, useNavigation, useSearchParams } from "react-router";
import { authenticate } from "../shopify.server";

const statuses = {
  active: "Active",
  draft: "Draft",
  archived: "Archived",
  unlisted: "Unlisted",
};

export const loader = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const params = new URL(request.url).searchParams;
  const title = (params.get("title") ?? "").trim().slice(0, 200);
  const requestedStatus = params.get("status");
  const status = Object.hasOwn(statuses, requestedStatus) ? requestedStatus : "";
  const before = params.get("before") || null;
  const after = before ? null : params.get("after") || null;
  const keywords = title.match(/[\p{L}\p{N}\p{M}]+/gu) ?? [];
  const query = [
    ...keywords.map((keyword) => `title:${keyword}*`),
    status && `status:${status}`,
  ].filter(Boolean).join(" AND ");

  try {
    const response = await admin.graphql(
      `#graphql
      query HomeProducts($first: Int, $last: Int, $after: String, $before: String, $query: String) {
        products(first: $first, last: $last, after: $after, before: $before, query: $query, sortKey: TITLE) {
          nodes { id title status vendor productType }
          pageInfo { hasNextPage hasPreviousPage startCursor endCursor }
        }
      }`,
      {
        variables: {
          first: before ? null : 20,
          last: before ? 20 : null,
          before,
          after,
          query: query || null,
        },
      },
    );
    const result = await response.json();
    if (!response.ok || result.errors?.length || !result.data?.products) {
      throw new Error("Shopify did not return the product list");
    }
    return { title, status, catalog: result.data.products };
  } catch (error) {
    if (error instanceof Response) throw error;
    return { title, status, catalog: null };
  }
};

export default function Home() {
  const { title, status, catalog } = useLoaderData();
  const [params, setSearchParams] = useSearchParams();
  const loading = useNavigation().state !== "idle";

  function updateCatalog(values) {
    const next = new URLSearchParams(params);
    for (const key of ["title", "status", "before", "after"]) {
      next.delete(key);
      if (values[key]) next.set(key, values[key]);
    }
    setSearchParams(next, { preventScrollReset: true });
  }

  return (
    <s-page heading="Easy Recommendation app">
      <s-section heading="Products">
        <form
          key={JSON.stringify([title, status])}
          onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            updateCatalog({ title: fields.get("title"), status: fields.get("status") });
          }}
        >
          <s-stack direction="inline" gap="base" alignItems="end">
            <s-search-field label="Search product names" name="title" value={title} />
            <s-select label="Status" name="status" value={status}>
              <s-option value="">All statuses</s-option>
              {Object.entries(statuses).map(([value, label]) => (
                <s-option key={value} value={value}>{label}</s-option>
              ))}
            </s-select>
            <s-button type="submit" variant="primary" loading={loading}>Search</s-button>
            <s-button
              disabled={loading}
              onClick={(event) => {
                event.currentTarget.closest("form").reset();
                updateCatalog({});
              }}
            >
              Reset
            </s-button>
          </s-stack>
        </form>

        {!catalog ? (
          <s-banner tone="critical">Could not load products. Select Search to try again.</s-banner>
        ) : (
          <>
            {catalog.nodes.length === 0 ? (
              <s-paragraph>{title || status ? "No products match your filters." : "No products in this store yet."}</s-paragraph>
            ) : (
              <s-table>
                <s-table-header-row>
                  <s-table-header listSlot="primary">Product</s-table-header>
                  <s-table-header listSlot="secondary">Status</s-table-header>
                  <s-table-header>Vendor</s-table-header>
                  <s-table-header>Type</s-table-header>
                </s-table-header-row>
                <s-table-body>
                  {catalog.nodes.map((product) => (
                    <s-table-row key={product.id}>
                      <s-table-cell>{product.title}</s-table-cell>
                      <s-table-cell>{statuses[product.status.toLowerCase()] ?? product.status}</s-table-cell>
                      <s-table-cell>{product.vendor || "—"}</s-table-cell>
                      <s-table-cell>{product.productType || "—"}</s-table-cell>
                    </s-table-row>
                  ))}
                </s-table-body>
              </s-table>
            )}
            {(catalog.pageInfo.hasPreviousPage || catalog.pageInfo.hasNextPage) && (
              <s-stack direction="inline" gap="small">
                <s-button
                  disabled={loading || !catalog.pageInfo.hasPreviousPage}
                  onClick={() => updateCatalog({ title, status, before: catalog.pageInfo.startCursor })}
                >
                  Previous
                </s-button>
                <s-button
                  disabled={loading || !catalog.pageInfo.hasNextPage}
                  onClick={() => updateCatalog({ title, status, after: catalog.pageInfo.endCursor })}
                >
                  Next
                </s-button>
              </s-stack>
            )}
          </>
        )}
      </s-section>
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
