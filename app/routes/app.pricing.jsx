import { useState } from "react";
import { useLoaderData, useNavigation, useSearchParams } from "react-router";
import { authenticate } from "../shopify.server";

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
      { variables: { first: before ? null : 20, last: before ? 20 : null, after, before } },
    );
    const { data, errors } = await response.json();
    return { catalog: response.ok && !errors?.length ? data?.products ?? null : null };
  } catch (error) {
    if (error instanceof Response) throw error;
    return { catalog: null };
  }
};

function formatPrice(amount, currencyCode) {
  return new Intl.NumberFormat("en", { style: "currency", currency: currencyCode }).format(Number(amount));
}

function formatPriceRange({ minVariantPrice, maxVariantPrice }) {
  const minimum = formatPrice(minVariantPrice.amount, minVariantPrice.currencyCode);
  const maximum = formatPrice(maxVariantPrice.amount, maxVariantPrice.currencyCode);
  return minimum === maximum ? minimum : `${minimum} – ${maximum}`;
}

export default function Pricing() {
  const { catalog } = useLoaderData();
  const [params, setSearchParams] = useSearchParams();
  const loading = useNavigation().state !== "idle";
  const page = catalog?.pageInfo;
  const [cart, setCart] = useState({});
  const cartItems = Object.values(cart);
  const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const total = cartItems.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);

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
      <s-section heading="Online Store products">
        {!catalog && <s-banner tone="critical">Could not load product prices.</s-banner>}
        {catalog?.nodes.length === 0 && (
          <s-paragraph>No active products are published to your Online Store.</s-paragraph>
        )}
        {catalog?.nodes.length > 0 && (
          <s-table>
            <s-table-header-row>
              <s-table-header listSlot="primary">Product</s-table-header>
              <s-table-header listSlot="secondary" format="currency">Price</s-table-header>
              <s-table-header>Action</s-table-header>
            </s-table-header-row>
            <s-table-body>
              {catalog.nodes.map((product) => {
                const [variant] = product.variants.nodes;
                const currencyCode = product.priceRangeV2.minVariantPrice.currencyCode;
                const imageUrl = product.featuredMedia?.preview?.image?.url;
                return (
                  <s-table-row key={product.id}>
                    <s-table-cell>
                      <s-stack direction="inline" gap="small" alignItems="center">
                        <s-thumbnail src={imageUrl} alt="" size="small" />
                        <s-text type="strong">{product.title}</s-text>
                      </s-stack>
                    </s-table-cell>
                    <s-table-cell>
                      <s-text fontVariantNumeric="tabular-nums">{formatPriceRange(product.priceRangeV2)}</s-text>
                    </s-table-cell>
                    <s-table-cell>
                      {variant?.availableForSale ? (
                        <s-stack gap="small-200">
                          <s-button
                            variant="secondary"
                            icon="plus"
                            accessibilityLabel={`Add ${variant.displayName} to cart`}
                            onClick={() => changeQuantity({ ...variant, currencyCode }, 1)}
                          >
                            Add to cart
                          </s-button>
                          {variant.title !== "Default Title" && (
                            <s-text color="subdued">{variant.title} · {formatPrice(variant.price, currencyCode)}</s-text>
                          )}
                        </s-stack>
                      ) : <s-badge>Unavailable</s-badge>}
                    </s-table-cell>
                  </s-table-row>
                );
              })}
            </s-table-body>
          </s-table>
        )}
        {(page?.hasPreviousPage || page?.hasNextPage) && (
          <s-stack direction="inline" gap="small">
            <s-button
              disabled={loading || !page.hasPreviousPage}
              onClick={() => changePage("before", page.startCursor)}
            >
              Previous
            </s-button>
            <s-button
              disabled={loading || !page.hasNextPage}
              onClick={() => changePage("after", page.endCursor)}
            >
              Next
            </s-button>
          </s-stack>
        )}
      </s-section>
      <s-section slot="aside" heading="Cart">
        <s-badge slot="accessory">{itemCount} {itemCount === 1 ? "item" : "items"}</s-badge>
        {cartItems.length === 0 ? (
          <s-box background="subdued" padding="base" borderRadius="base">
            <s-stack gap="small" alignItems="center">
              <s-icon type="cart" />
              <s-text color="subdued">Your cart is empty.</s-text>
            </s-stack>
          </s-box>
        ) : (
          <s-stack gap="base">
            {cartItems.map((item) => (
              <s-stack key={item.id} gap="small">
                <s-text type="strong">{item.displayName}</s-text>
                <s-text color="subdued">{formatPrice(item.price, item.currencyCode)} each</s-text>
                <s-stack direction="inline" gap="small" alignItems="center">
                  <s-button icon="minus" accessibilityLabel={`Decrease quantity of ${item.displayName}`} onClick={() => changeQuantity(item, -1)} />
                  <s-text>{item.quantity}</s-text>
                  <s-button icon="plus" accessibilityLabel={`Increase quantity of ${item.displayName}`} onClick={() => changeQuantity(item, 1)} />
                  <s-button variant="tertiary" icon="delete" accessibilityLabel={`Remove ${item.displayName}`} onClick={() => changeQuantity(item, -item.quantity)} />
                </s-stack>
                <s-divider />
              </s-stack>
            ))}
            <s-box background="subdued" padding="base" borderRadius="base">
              <div role="status">
                <s-stack direction="inline" justifyContent="space-between" gap="small">
                  <s-text type="strong">Total</s-text>
                  <s-text type="strong" fontVariantNumeric="tabular-nums">
                    {formatPrice(total, cartItems[0].currencyCode)}
                  </s-text>
                </s-stack>
              </div>
            </s-box>
          </s-stack>
        )}
      </s-section>
    </s-page>
  );
}
