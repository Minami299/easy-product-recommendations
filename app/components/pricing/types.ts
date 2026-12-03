import type { PageInfo } from "../../products/catalog.types";

export type Price = { amount: string; currencyCode: string };
export type PriceRange = { minVariantPrice: Price; maxVariantPrice: Price };

type Variant = {
  id: string;
  title: string;
  displayName: string;
  price: string;
  availableForSale: boolean;
};

type PricedVariant = Variant & { currencyCode: string };
export type PricingCartItems = Record<
  string,
  PricedVariant & { quantity: number }
>;
export type ChangeQuantity = (variant: PricedVariant, delta: number) => void;

export type PricingProducts = {
  pageInfo: PageInfo;
  nodes: {
    id: string;
    title: string;
    featuredMedia?: { preview?: { image?: { url: string } } };
    variants: { nodes: Variant[] };
    priceRangeV2: PriceRange;
  }[];
};
