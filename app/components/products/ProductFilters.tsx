import { statuses } from "../../products/constants";
import type {
  ProductFilterOptions,
  ProductFilters as Filters,
  UpdateProductCatalog,
} from "../../products/catalog.types";

const allOptionsValue = "all";
const optionPrefix = "value:";

function filterOptionValue(value: string | null) {
  return value ? optionPrefix + value : allOptionsValue;
}

export default function ProductFilters({
  filters,
  filterOptions,
  loading,
  updateCatalog,
}: {
  filters: Filters;
  filterOptions: ProductFilterOptions;
  loading: boolean;
  updateCatalog: UpdateProductCatalog;
}) {
  return (
    <form
      key={JSON.stringify(filters)}
      onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const values: Partial<Filters> = {
          title: fields.get("title") as string,
        };
        for (const key of ["status", "vendor", "productType"] as const) {
          const value = fields.get(key);
          if (typeof value === "string" && value.startsWith(optionPrefix)) {
            values[key] = value.slice(optionPrefix.length);
          }
        }
        updateCatalog(values);
      }}
    >
      <s-stack gap="base">
        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(100%, 11rem), 1fr))",
            gap: "1rem",
            alignItems: "end",
          }}
        >
          <s-search-field
            label="Product name"
            name="title"
            value={filters.title}
          />
          <s-select
            label="Status"
            name="status"
            value={filterOptionValue(filters.status)}
          >
            <s-option value={allOptionsValue}>All statuses</s-option>
            {Object.entries(statuses).map(([value, label]) => (
              <s-option key={value} value={filterOptionValue(value)}>
                {label}
              </s-option>
            ))}
          </s-select>
          <s-select
            label="Vendor"
            name="vendor"
            value={filterOptionValue(filters.vendor)}
          >
            <s-option value={allOptionsValue}>All vendors</s-option>
            {filterOptions.vendor.values.map((vendor) => (
              <s-option key={vendor} value={filterOptionValue(vendor)}>
                {vendor}
              </s-option>
            ))}
          </s-select>
          <s-select
            label="Product type"
            name="productType"
            value={filterOptionValue(filters.productType)}
          >
            <s-option value={allOptionsValue}>All product types</s-option>
            {filterOptions.productType.values.map((productType) => (
              <s-option
                key={productType}
                value={filterOptionValue(productType)}
              >
                {productType}
              </s-option>
            ))}
          </s-select>
        </div>
        {(filterOptions.vendor.unavailable ||
          filterOptions.productType.unavailable) && (
          <s-banner tone="warning">
            Some filter options could not load. Select Apply filters to retry.
          </s-banner>
        )}
        <s-stack direction="inline" gap="small">
          <s-button type="submit" variant="primary" loading={loading}>
            Apply filters
          </s-button>
          <s-button
            disabled={loading}
            onClick={(event) => {
              event.currentTarget.closest("form")?.reset();
              updateCatalog({});
            }}
          >
            Reset
          </s-button>
        </s-stack>
      </s-stack>
    </form>
  );
}
