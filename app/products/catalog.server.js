import { authenticate } from "../shopify.server";
import { statuses } from "./constants";

function quoteSearchValue(value) {
  return '"' + value.replace(/["\\:()]/g, "\\$&") + '"';
}

async function loadFilterOptions(admin, field, selected) {
  const values = new Set(selected ? [selected] : []);
  let after = null;
  let unavailable = false;
  try {
    do {
      const response = await admin.graphql(
        `#graphql
        query HomeFilterOptions($after: String) {
          options: ${field}(first: 1000, after: $after) {
            nodes
            pageInfo { hasNextPage endCursor }
          }
        }`,
        { variables: { after } },
      );
      const result = await response.json();
      const options = result.data?.options;
      if (!response.ok || result.errors?.length || !options) {
        throw new Error("Shopify did not return filter options");
      }
      for (const entry of options.nodes) {
        const value = entry.trim();
        if (value) values.add(value);
      }
      after = options.pageInfo.hasNextPage ? options.pageInfo.endCursor : null;
    } while (after);
  } catch (error) {
    if (error instanceof Response) throw error;
    unavailable = true;
  }
  return {
    values: [...values].sort((a, b) => a.localeCompare(b)),
    unavailable,
  };
}

async function loadInventoryLocations(admin) {
  const locations = [];
  let after = null;
  try {
    do {
      const response = await admin.graphql(
        `#graphql
        query HomeInventoryLocations($after: String) {
          locations(first: 100, after: $after) {
            nodes { id name }
            pageInfo { hasNextPage endCursor }
          }
        }`,
        { variables: { after } },
      );
      const result = await response.json();
      const page = result.data?.locations;
      if (!response.ok || result.errors?.length || !page) return null;
      locations.push(...page.nodes);
      after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
    } while (after);
    return locations;
  } catch (error) {
    if (error instanceof Response) throw error;
    return null;
  }
}

export const loadProductCatalog = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const params = new URL(request.url).searchParams;
  const title = (params.get("title") ?? "").trim().slice(0, 200);
  const requestedStatus = params.get("status");
  const status = Object.hasOwn(statuses, requestedStatus)
    ? requestedStatus
    : "";
  const vendor = (params.get("vendor") ?? "").trim().slice(0, 255);
  const productType = (params.get("productType") ?? "").trim().slice(0, 255);
  const filters = { title, status, vendor, productType };
  const [vendorOptions, typeOptions, locations] = await Promise.all([
    loadFilterOptions(admin, "productVendors", vendor),
    loadFilterOptions(admin, "productTypes", productType),
    loadInventoryLocations(admin),
  ]);
  const filterOptions = { vendor: vendorOptions, productType: typeOptions };
  const before = params.get("before") || null;
  const after = before ? null : params.get("after") || null;
  const keywords = title.match(/[\p{L}\p{N}\p{M}]+/gu) ?? [];
  const query = [
    ...keywords.map((keyword) => `title:${keyword}*`),
    status && `status:${status}`,
    vendor && `vendor:${quoteSearchValue(vendor)}`,
    productType && `product_type:${quoteSearchValue(productType)}`,
  ]
    .filter(Boolean)
    .join(" AND ");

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
          first: before ? null : 6,
          last: before ? 6 : null,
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
    return { filters, filterOptions, locations, catalog: result.data.products };
  } catch (error) {
    if (error instanceof Response) throw error;
    return { filters, filterOptions, locations, catalog: null };
  }
};
