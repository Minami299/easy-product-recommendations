import { boundary } from "@shopify/shopify-app-react-router/server";
import { useState } from "react";
import {
  useFetcher,
  useLoaderData,
  useNavigation,
  useSearchParams,
} from "react-router";
import AddProduct from "../components/products/AddProduct";
import ProductActionModal from "../components/products/ProductActionModal";
import ProductFilters from "../components/products/ProductFilters";
import ProductTable from "../components/products/ProductTable";

export { loadProductCatalog as loader } from "../products/catalog.server";
export { productAction as action } from "../products/product-action.server";

const filterKeys = ["title", "status", "vendor", "productType"];

export default function Home() {
  const { filters, filterOptions, catalog, locations } = useLoaderData();
  const [params, setSearchParams] = useSearchParams();
  const loading = useNavigation().state !== "idle";
  const mutation = useFetcher();
  const [selection, setSelection] = useState(null);

  function openProductAction(product, intent) {
    mutation.reset();
    setSelection((previous) => ({
      product,
      intent,
      revision: (previous?.revision ?? 0) + 1,
    }));
  }

  function updateCatalog(values) {
    const next = new URLSearchParams(params);
    for (const key of [...filterKeys, "before", "after"]) {
      next.delete(key);
      if (values[key]) next.set(key, values[key]);
    }
    setSearchParams(next, { preventScrollReset: true });
  }

  return (
    <s-page heading="Easy Recommendation app">
      <s-section heading="Products">
        <AddProduct locations={locations} />
        <ProductActionModal mutation={mutation} selection={selection} />
        <ProductFilters
          filters={filters}
          filterOptions={filterOptions}
          loading={loading}
          updateCatalog={updateCatalog}
        />
        <ProductTable
          catalog={catalog}
          filters={filters}
          hasCursor={params.has("before") || params.has("after")}
          loading={loading}
          saving={mutation.state !== "idle"}
          openProductAction={openProductAction}
          updateCatalog={updateCatalog}
        />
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
