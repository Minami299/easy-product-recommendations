import { formatPrice } from "./formatPrice";
import type { ChangeQuantity, PriceRange, PricingProducts } from "./types";

function formatPriceRange({ minVariantPrice, maxVariantPrice }: PriceRange) {
  const minimum = formatPrice(
    minVariantPrice.amount,
    minVariantPrice.currencyCode,
  );
  const maximum = formatPrice(
    maxVariantPrice.amount,
    maxVariantPrice.currencyCode,
  );
  return minimum === maximum ? minimum : `${minimum} – ${maximum}`;
}

export default function PricingCatalog({
  catalog,
  loading,
  changePage,
  changeQuantity,
}: {
  catalog: PricingProducts | null;
  loading: boolean;
  changePage: (direction: "before" | "after", cursor: string) => void;
  changeQuantity: ChangeQuantity;
}) {
  const page = catalog?.pageInfo;

  return (
    <s-section heading="Online Store products">
      {!catalog && (
        <s-banner tone="critical">Could not load product prices.</s-banner>
      )}
      {catalog?.nodes.length === 0 && (
        <s-paragraph>
          No active products are published to your Online Store.
        </s-paragraph>
      )}
      {catalog && catalog.nodes.length > 0 && (
        <s-table>
          <s-table-header-row>
            <s-table-header listSlot="primary">Product</s-table-header>
            <s-table-header listSlot="secondary" format="currency">
              Price
            </s-table-header>
            <s-table-header>Action</s-table-header>
          </s-table-header-row>
          <s-table-body>
            {catalog.nodes.map((product) => {
              const [variant] = product.variants.nodes;
              const currencyCode =
                product.priceRangeV2.minVariantPrice.currencyCode;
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
                    <s-text fontVariantNumeric="tabular-nums">
                      {formatPriceRange(product.priceRangeV2)}
                    </s-text>
                  </s-table-cell>
                  <s-table-cell>
                    {variant?.availableForSale ? (
                      <s-stack gap="small-200">
                        <s-button
                          variant="secondary"
                          icon="plus"
                          accessibilityLabel={`Add ${variant.displayName} to cart`}
                          onClick={() =>
                            changeQuantity({ ...variant, currencyCode }, 1)
                          }
                        >
                          Add to cart
                        </s-button>
                        {variant.title !== "Default Title" && (
                          <s-text color="subdued">
                            {variant.title} ·{" "}
                            {formatPrice(variant.price, currencyCode)}
                          </s-text>
                        )}
                      </s-stack>
                    ) : (
                      <s-badge>Unavailable</s-badge>
                    )}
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
  );
}
