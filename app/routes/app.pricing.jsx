import { useState } from "react";
import { useLoaderData, useNavigation, useSearchParams } from "react-router";
import { authenticate } from "../shopify.server";
import PricingCatalog from "../components/pricing/PricingCatalog";
import PricingCart from "../components/pricing/PricingCart";

export const loader = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const params = new URL(request.url).searchParams;
  const before = params.get("before") || null;
  const after = before ? null : params.get("after") || null;

  try {
    const response = await admin.graphql(
      `#graphql
      query PricingProducts($first: Int, $last: Int, $after: String, $before: String) {
        products(
          first: $first
          last: $last
          after: $after
          before: $before
          query: "status:active AND published_status:published"
          sortKey: TITLE
        ) {
          nodes {
            id
            title
            featuredMedia {
              preview {
                image { url(transform: { maxWidth: 96, maxHeight: 96 }) }
              }
            }
            variants(first: 1) {
              nodes { id title displayName price availableForSale }
            }
            priceRangeV2 {
              minVariantPrice { amount currencyCode }
              maxVariantPrice { amount currencyCode }
            }
          }
          pageInfo { hasPreviousPage hasNextPage startCursor endCursor }
        }
      }`,
      {
        variables: {
          first: before ? null : 20,
          last: before ? 20 : null,
          after,
          before,
        },
      },
    );
    const { data, errors } = await response.json();
    return {
      catalog: response.ok && !errors?.length ? (data?.products ?? null) : null,
    };
  } catch (error) {
    if (error instanceof Response) throw error;
    return { catalog: null };
  }
};

export default function Pricing() {
  const { catalog } = useLoaderData();
  const [params, setSearchParams] = useSearchParams();
  const loading = useNavigation().state !== "idle";
  const [cart, setCart] = useState({});

  function changeQuantity(variant, delta) {
    setCart((current) => {
      const quantity = (current[variant.id]?.quantity ?? 0) + delta;
      const next = { ...current };
      if (quantity > 0) next[variant.id] = { ...variant, quantity };
      else delete next[variant.id];
      return next;
    });
  }

  function changePage(direction, cursor) {
    const next = new URLSearchParams(params);
    next.delete("after");
    next.delete("before");
    next.set(direction, cursor);
    setSearchParams(next, { preventScrollReset: true });
  }

  return (
    <s-page heading="Pricing" inlineSize="base">
      <PricingCatalog
        catalog={catalog}
        loading={loading}
        changePage={changePage}
        changeQuantity={changeQuantity}
      />
      <PricingCart cart={cart} changeQuantity={changeQuantity} />
    </s-page>
  );
}
