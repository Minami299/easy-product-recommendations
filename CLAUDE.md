@AGENTS.md

# Easy Recommendation app

An embedded Shopify app that recommends products on product detail pages (PDPs) and eligible checkouts. Merchants can replace Shopify-generated recommendations, track performance, and manage their plan in Shopify Admin.

The project uses React Router file-based routes, Shopify's React Router SDK, Polaris web components, and Prisma with SQLite for local session storage. Extensions belong under `extensions/`. Preserve the existing Shopify authentication flow and webhook endpoints when extending the app.

## Admin pages

| Page | Route | What merchants can do |
| --- | --- | --- |
| Home | `/app` | View total recommendation impressions, monthly usage and remaining allowance, top recommended products, and a step-by-step How to use section. |
| Recommendations | `/app/recommendations` | Search source products, filter by placement and recommendation source, preview effective recommendations, and create, edit, reorder, or remove overrides. |
| Pricing | `/app/pricing` | Compare plans, open Shopify's plan-selection flow, and see the active plan, monthly usage, and remaining allowance. |

How to use lives on Home and links to a section on that page. Embedded navigation has exactly three pages.

| Plan | Monthly price (USD) | Recommendations per month |
| --- | ---: | ---: |
| Free | $0 | 100 |
| Standard | $29 | 1,000 |
| Enterprise | $59 | Unlimited |

## Step 1 — Establish storage and shop isolation

1. Apply the app-owned definitions in `shopify.app.toml` to a development shop and test creation, reads, and updates through the Admin GraphQL API. Keep direct storefront access disabled. Look up definitions by type, since their IDs can change after reinstall.
2. Store one `$app:recommendation` override per source product and placement, with a deterministic handle derived from the source product ID and `pdp` or `checkout`. Save the ordered product references. Validate shop ownership, prevent self-references and duplicates, and require at least one eligible product when saving. Removing the entry restores Shopify recommendations.
3. Store monthly aggregates in `$app:recommendation_analytics`, one entry per shop-local month, placement, and recommended product. Use deterministic handles and a string product GID so historical totals survive product deletion. Store impressions, clicks, and successful adds. Resolve product titles in bulk for display and use a deleted-product label when a product can no longer be loaded.
4. Use a shared transactional production database for sessions, the usage ledger, event deduplication, and pending aggregate writes. Keep Shopify metaobjects as the persistent merchant-facing representation of overrides and analytics. The ledger enforces hard limits and the worker reconciles absolute snapshot totals to metaobjects. Make retries idempotent and serialize snapshot publishing per aggregate key so delayed writes cannot replace newer totals.
5. Partition reads, writes, jobs, and caches by verified shop identity. Handle uninstalls and required privacy webhooks, stop jobs for uninstalled shops, and apply retention and deletion rules. Treat reinstall as a new installation unless existing Shopify entries can be resolved and reconciled. [Shopify metaobject definitions](https://shopify.dev/docs/apps/build/metaobjects/manage-metaobject-definitions)

## Step 2 — Build the recommendation service and management page

1. Page through the source product catalog. Add title and SKU search, placement and source filters, and a product detail panel showing each placement's current results and their source. Load Shopify suggestions on demand for visible or selected products and cache briefly per shop, market, and product.
2. Use Shopify Storefront API `productRecommendations` with the related intent as the default. A saved override replaces the entire Shopify list on its placement. Remove unpublished, unavailable, duplicate, and ineligible items before applying the display limit. An override with no eligible items produces an empty placement until the merchant fixes or removes it.
3. Use the current product on PDPs. In checkout, resolve recommendations in cart-line order for distinct source products, merge the results, and remove products already in the cart. Refresh when relevant cart lines change. Use market-aware prices and eligible variants on both surfaces.
4. Add product picking, ordered editing, preview, save, and remove actions. Provide loading, empty, permission, and retry states. Refresh affected recommendation queries after a save. Test overrides on each placement, removal, deleted products, empty Shopify results, and temporary Shopify API errors. [Shopify productRecommendations](https://shopify.dev/docs/api/storefront/latest/queries/productRecommendations)

## Step 3 — Implement usage, billing, and tracking

1. Define one used recommendation as one recommended product card the server authorizes for delivery on either surface. Track a visible card separately as an impression so usage and impression totals can differ. Calculate months on the calendar in the shop's IANA time zone and show the reset date. Exclude previews, duplicate retries, clicks, and adds from quota debits.
2. Configure the three monthly subscriptions in Shopify App Pricing. Link plan selection from Pricing and verify the active entitlement server-side. Reconcile subscription changes from Shopify, preserve the month's already-used count after switching plans, and apply the confirmed plan's limit. Show zero remaining when used exceeds a newly active cap and show Unlimited on Enterprise.
3. Add the Shopify app proxy scope and configuration alongside working resource routes. Map a storefront path such as `/apps/easy-recommendations` to a backend endpoint. Accept recommendation delivery and analytics requests through the proxy, authenticate with `authenticate.public.appProxy`, and derive the shop from the verified request. Use the configured per-store storefront path. For checkout, enable extension network access and CORS, verify the checkout session token, and require its shop to agree with the proxy shop.
4. Resolve eligible cards before atomically authorizing delivery and debiting quota. Bind an idempotency key to the shop, placement, and request context. Replays return the prior authorization. Near the cap, authorize only as many cards as remain. When entitlement or quota cannot be verified, hide the placement and leave shopping and checkout available.
5. Return a short-lived signed delivery token for each authorized card. Accept impression, click, and successful-add events for issued cards, reject invalid or replayed events, and report events against the card's delivery month. Exclude editor previews and avoid storing buyer identity. Apply rate limits and appropriate consent checks. Keep analytics ingestion separate from the cart mutation so tracking errors cannot block a purchase.
6. Publish aggregate snapshots asynchronously with retries and backoff. Monitor rejected requests, duplicate rates, outbox backlog, and divergence between the ledger and published snapshots. Test concurrent requests at the quota boundary, duplicate and delayed events, month rollover, upgrades, downgrades, proxy authentication, and shop isolation. [Shopify App Pricing](https://shopify.dev/docs/apps/launch/billing/shopify-app-pricing) · [Shopify app proxies](https://shopify.dev/docs/apps/build/online-store/app-proxies)

## Step 4 — Build the PDP theme app block

1. Create a theme app extension with a block for product templates. Provide merchant settings for heading, maximum cards, grid/slider/list layout, show price, show add to cart, and supported colors.
2. Use the current product and locale-aware storefront URLs. Scope styles and behavior to each block instance, support keyboard navigation and reduced motion, and ship accessible slider controls.
3. Add the selected sellable variant through Shopify's cart API and confirm success before sending a tracking event. Link to the product for items that require options the card cannot capture. Hide the block when no recommendations are available.
4. Verify placement and preview in the theme editor, mobile and keyboard behavior, multiple block instances, localization, unavailable variants, and cart failure recovery. [Theme app extensions](https://shopify.dev/docs/apps/build/online-store/theme-app-extensions)

## Step 5 — Build the checkout UI extension

1. Create a checkout block for an eligible purchase checkout target. Configure it through the checkout editor and show installation instructions only where applicable. Information, shipping, and payment extensions require Shopify Plus, regardless of the app plan.
2. Provide checkout-supported settings for heading, item count, layout, and the add-to-cart toggle. Use Shopify components for grid and list. Provide a paged presentation with supported components if the target permits it. Checkout styling follows Shopify's components and branding controls, which limit arbitrary colors and custom slider behavior.
3. Request recommendations and send events through the storefront app proxy with checkout authentication. Handle CORS preflight and unavailable endpoints. Password-protected storefronts cannot serve checkout app proxy requests, so use an eligible unprotected development store to verify integration.
4. Guard cart changes with checkout cart instructions and use Shopify's cart-line API for an eligible variant. Handle accelerated checkout restrictions and failed updates without blocking checkout. Verify checkout editor settings, authenticated and guest checkout, cart changes, and quota exhaustion. [Checkout UI extensions](https://shopify.dev/docs/api/checkout-ui-extensions/latest) · [Checkout network and proxy capabilities](https://shopify.dev/docs/apps/build/checkout/capabilities)

## Step 6 — Finish Home, Pricing, and merchant onboarding

1. Build Polaris dashboard widgets for total impressions, monthly recommendations used and remaining, clicks, and successful adds. Show top recommended products by impressions and let merchants filter by date range supported by monthly snapshots and by placement. Show zero states and distinguish live quota usage from delayed analytics.
2. Finish Pricing with all plan cards, the active plan, a usage meter, the reset date, and a Shopify plan-selection link. Show the current cap and verified entitlement on the return from Shopify.
3. Add a How to use section to Home. Walk merchants through choosing a plan, adding the PDP block in the theme editor, configuring checkout on eligible stores, creating a recommendation override, previewing and testing, and reading usage and analytics.
4. Verify each admin page by direct URL and through navigation in an authenticated shop. Test empty stores, large catalogs, multiple markets, unavailable products, and plan limits. Check the buyer journey with both extensions and confirm that app errors leave checkout usable.

## Step 7 — Prepare and release

1. Run lint, type checking, the production build, and targeted tests for recommendation precedence, quota concurrency, and tracking idempotency. Validate the Shopify config, GraphQL requests, and extension bundles with the Shopify AI Toolkit and CLI.
2. Deploy the backend and apply database migrations before publishing the Shopify app version. Verify definitions, scope grants, proxy routes, checkout network access, billing configuration, and webhook subscriptions on a development shop. Retire scaffold definitions and the demo price-change subscription only after checking whether they contain data or have consumers.
3. Run an end-to-end smoke test on a theme and a Plus checkout, then verify analytics metaobjects and admin widgets against the usage ledger. Record known limitations and monitor quota errors, proxy latency, and analytics freshness after release.

## Project progress

Update this section in the same change whenever a feature is completed. Record the date, the delivered behavior, and verification. Keep partial work marked in progress until its acceptance checks pass.

- **2026-12-01 · Admin page structure complete locally.** Home, Recommendations, and Pricing are registered under `/app`. Home links to the other two pages. Recommendations and Pricing have empty states. Lint, type checking, production build, and route inspection passed. Authenticated admin smoke testing remains pending.
- **2026-12-01 · Roadmap and local configuration complete.** Added this implementation plan, updated the app name in configuration and on Home, and declared app-owned recommendation override and analytics definitions. TOML parsing, lint, type checking, and the production build passed. Shopify CLI validation requires an authenticated session. Applying the definitions to a development shop remains pending.
- **2026-12-01 · Checkout extension scaffold generated.** Shopify CLI created `extensions/checkout-recommendations` using the Preact template and finished installing dependencies. Recommendation rendering, merchant settings, and checkout preview remain pending.
- **2026-12-01 · PDP theme extension scaffold generated.** Shopify CLI created `extensions/product-recommendations` as a theme app extension. Verified the `assets`, `blocks`, and `locales` folder structure. The generated example block is ready to be replaced by the PDP recommendations block.
- **2026-12-01 · Home product catalog implemented locally.** Home loads Shopify products with title keyword prefix search, status filtering, and cursor pagination. Focused lint, type checking, production build, and product-loader checks passed. Authenticated Shopify Admin verification remains pending. Full lint reports a generated checkout declaration issue.
- **2026-12-01 · Pricing product catalog implemented locally.** Pricing lists active products published to Online Store with base prices or variant price ranges and cursor pagination. Focused lint, type checking, production build, and pricing checks passed. Authenticated Shopify Admin verification remains pending.
- **2026-12-01 · Pricing cart implemented locally.** Merchants can add the first variant when available, adjust quantity, remove items, and see the total in the Pricing page cart. The cart is held in page state. Focused lint, type checking, production build, and quantity checks passed. Authenticated Shopify Admin verification remains pending.
- **2026-12-01 · Pricing layout refined locally.** Added product thumbnails and clearer price and action columns. The cart now shows an item count, compact quantity controls, and a separate total. Focused lint, type checking, and production build passed. Visual verification in Shopify Admin remains pending.
- **Planned.** Storage and usage ledger, recommendation service and admin overrides, Shopify billing, app proxy and analytics pipeline, PDP block behavior, checkout extension functionality, dashboard widgets, onboarding, and release verification.
