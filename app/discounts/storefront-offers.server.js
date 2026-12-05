const query = `#graphql
  query StorefrontOffers($after: String) {
    shop { currencyCode }
    discountNodes(first: 5, after: $after, query: "discount_type:bogo status:active context:all") {
      pageInfo { hasNextPage endCursor }
      nodes {
        id
        discount {
          ... on DiscountAutomaticBxgy {
            status startsAt endsAt context { __typename }
            customerBuys { ...PurchaseTerms }
            customerGets { ...RewardTerms }
          }
          ... on DiscountCodeBxgy {
            status startsAt endsAt context { __typename }
            customerBuys { ...PurchaseTerms }
            customerGets { ...RewardTerms }
            codes(first: 1) { nodes { code } pageInfo { hasNextPage } }
            usageLimit asyncUsageCount
          }
        }
      }
    }
  }

  fragment PurchaseTerms on DiscountCustomerBuys {
    isOneTimePurchase
    value { ... on DiscountQuantity { quantity } ... on DiscountPurchaseAmount { amount } }
    items { ...OfferProducts }
  }

  fragment RewardTerms on DiscountCustomerGets {
    appliesOnOneTimePurchase
    value {
      ... on DiscountOnQuantity {
        quantity { quantity }
        effect {
          ... on DiscountPercentage { percentage }
          ... on DiscountAmount { amount { amount currencyCode } appliesOnEachItem }
        }
      }
    }
    items { ...OfferProducts }
  }

  fragment OfferProducts on DiscountProducts {
    products(first: 20) { nodes { id handle } pageInfo { hasNextPage } }
    productVariants(first: 20) { nodes { id product { id handle } } pageInfo { hasNextPage } }
  }
`;

const cache = new Map();

export async function loadStorefrontOffers(admin, shop, productId) {
  let entry = cache.get(shop);
  if (!entry || entry.until <= Date.now()) {
    if (cache.size >= 100) cache.delete(cache.keys().next().value);
    entry = { until: Date.now() + 15_000, offers: readOffers(admin) };
    cache.set(shop, entry);
  }

  try {
    const offers = await entry.offers;
    const now = Date.now();
    return offers.flatMap(({ id, startsAt, endsAt, purchases, rewards, terms }) => {
      const source = purchases.get(productId);
      if (!source || Date.parse(startsAt) > now || (endsAt && Date.parse(endsAt) <= now)) return [];
      return Array.from(rewards.values(), (reward) => ({
        id, ...terms, reward, sourceVariantIds: source.variantIds,
        purchases: Array.from(purchases.values(), ({ id, variantIds }) => ({ id, variantIds })),
      }));
    });
  } catch (error) {
    if (cache.get(shop) === entry) cache.delete(shop);
    throw error;
  }
}

async function readOffers(admin) {
  const offers = [];
  let after = null;
  do {
    const response = await admin.graphql(query, { variables: { after } });
    const { data, errors } = await response.json();
    if (!response.ok || errors?.length || !data?.discountNodes) {
      throw new Error("Could not read Shopify Buy X Get Y discounts.");
    }

    for (const { id, discount } of data.discountNodes.nodes) {
      if (discount.status !== "ACTIVE" || discount.context.__typename !== "DiscountBuyerSelectionAll") continue;

      const code = discount.codes?.nodes[0]?.code ?? null;
      if (discount.codes && (
        !code || discount.codes.pageInfo.hasNextPage ||
        (discount.usageLimit != null && discount.asyncUsageCount >= discount.usageLimit)
      )) continue;

      const { customerBuys: buy, customerGets: get } = discount;
      const effect = get.value.effect;
      if (
        !buy.isOneTimePurchase || !get.appliesOnOneTimePurchase ||
        !(get.value.quantity?.quantity > 0) ||
        (!(effect?.percentage > 0 && effect.percentage <= 1) && !(effect?.amount?.amount > 0))
      ) continue;

      const purchases = selectedProducts(buy.items);
      const rewards = selectedProducts(get.items);
      if (!purchases.size || !rewards.size) continue;

      offers.push({
        id, purchases, rewards,
        startsAt: discount.startsAt,
        endsAt: discount.endsAt,
        terms: {
          buyQuantity: Number(buy.value.quantity) || null,
          buyAmount: buy.value.amount ?? null,
          shopCurrency: data.shop.currencyCode,
          getQuantity: Number(get.value.quantity.quantity),
          percentage: effect.percentage ?? null,
          amount: effect.amount ? { ...effect.amount, appliesOnEachItem: effect.appliesOnEachItem } : null,
          code,
        },
      });
    }
    const { hasNextPage, endCursor } = data.discountNodes.pageInfo;
    after = hasNextPage ? endCursor : null;
  } while (after);
  return offers;
}

function selectedProducts(items) {
  // shortcut: Display explicit product rules with up to 20 products and 20 variant selections per side.
  if (!items.products || items.products.pageInfo.hasNextPage || items.productVariants.pageInfo.hasNextPage) return new Map();

  const products = new Map();
  for (const { id, handle } of items.products.nodes) {
    const productId = id.split("/").pop();
    products.set(productId, { id: productId, handle, variantIds: null });
  }
  for (const { id, product } of items.productVariants.nodes) {
    const productId = product.id.split("/").pop();
    if (!products.has(productId)) products.set(productId, { id: productId, handle: product.handle, variantIds: [] });
    products.get(productId).variantIds?.push(id.split("/").pop());
  }
  return products;
}
