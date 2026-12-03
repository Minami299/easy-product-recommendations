import { statuses } from "../../products/constants";
import type {
  CatalogProduct,
  PageInfo,
  ProductFilters,
  ProductSelection,
  UpdateProductCatalog,
} from "../../products/catalog.types";

export default function ProductTable({
  catalog,
  filters,
  hasCursor,
  loading,
  saving,
  openProductAction,
  updateCatalog,
}: {
  catalog: { nodes: CatalogProduct[]; pageInfo: PageInfo } | null;
  filters: ProductFilters;
  hasCursor: boolean;
  loading: boolean;
  saving: boolean;
  openProductAction: (
    product: CatalogProduct,
    intent: ProductSelection["intent"],
  ) => void;
  updateCatalog: UpdateProductCatalog;
}) {
  return !catalog ? (
    <s-banner tone="critical">
      Could not load products. Select Apply filters to try again.
    </s-banner>
  ) : (
    <>
      {catalog.nodes.length === 0 ? (
        <s-paragraph>
          {Object.values(filters).some(Boolean)
            ? "No products match your filters."
            : "No products in this store yet."}
        </s-paragraph>
      ) : (
        <s-table>
          <s-table-header-row>
            <s-table-header listSlot="primary">Product</s-table-header>
            <s-table-header listSlot="secondary">Status</s-table-header>
            <s-table-header>Vendor</s-table-header>
            <s-table-header>Type</s-table-header>
            <s-table-header>Thao tác</s-table-header>
          </s-table-header-row>
          <s-table-body>
            {catalog.nodes.map((product) => (
              <s-table-row key={product.id}>
                <s-table-cell>{product.title}</s-table-cell>
                <s-table-cell>
                  {statuses[
                    product.status.toLowerCase() as keyof typeof statuses
                  ] ?? product.status}
                </s-table-cell>
                <s-table-cell>{product.vendor || "—"}</s-table-cell>
                <s-table-cell>{product.productType || "—"}</s-table-cell>
                <s-table-cell>
                  <s-stack direction="inline" gap="small">
                    <s-button
                      accessibilityLabel={`Sửa ${product.title}`}
                      disabled={saving || loading || undefined}
                      onClick={() => openProductAction(product, "update")}
                    >
                      Sửa
                    </s-button>
                    <s-button
                      accessibilityLabel={`Xóa ${product.title}`}
                      disabled={saving || loading || undefined}
                      tone="critical"
                      onClick={() => openProductAction(product, "delete")}
                    >
                      Xóa
                    </s-button>
                  </s-stack>
                </s-table-cell>
              </s-table-row>
            ))}
          </s-table-body>
        </s-table>
      )}
      {catalog.nodes.length === 0 && hasCursor && (
        <s-button disabled={loading} onClick={() => updateCatalog(filters)}>
          Về trang đầu
        </s-button>
      )}
      {(catalog.pageInfo.hasPreviousPage || catalog.pageInfo.hasNextPage) && (
        <s-stack direction="inline" gap="small">
          <s-button
            disabled={loading || !catalog.pageInfo.hasPreviousPage}
            onClick={() =>
              updateCatalog({
                ...filters,
                before: catalog.pageInfo.startCursor,
              })
            }
          >
            Previous
          </s-button>
          <s-button
            disabled={loading || !catalog.pageInfo.hasNextPage}
            onClick={() =>
              updateCatalog({
                ...filters,
                after: catalog.pageInfo.endCursor,
              })
            }
          >
            Next
          </s-button>
        </s-stack>
      )}
    </>
  );
}
