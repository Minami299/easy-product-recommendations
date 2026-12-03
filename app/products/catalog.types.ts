import type { loadProductCatalog } from "./catalog.server";

type CatalogResult = Awaited<ReturnType<typeof loadProductCatalog>>;

export type ProductFilters = CatalogResult["filters"];
export type ProductFilterOptions = CatalogResult["filterOptions"];
export type UpdateProductCatalog = (
  values: Partial<ProductFilters> & { before?: string; after?: string },
) => void;

export type PageInfo = {
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  startCursor: string;
  endCursor: string;
};

export type CatalogProduct = {
  id: string;
  title: string;
  status: string;
  vendor: string;
  productType: string;
};

export type ProductSelection = {
  product: CatalogProduct;
  intent: "update" | "delete";
  revision: number;
};

export type InventoryLocation = { id: string; name: string };
export type ProductCollection = { id: string; title: string };
