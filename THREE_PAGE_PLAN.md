# Three pages in Shopify Admin

Replace the scaffold screens with three merchant-facing pages using the app’s existing Shopify layout.

| Page | Route | Content |
| --- | --- | --- |
| Home | `/app` | Introduce Easy Product Recommendations and link to Recommendations and Pricing. |
| Recommendations | `/app/recommendations` | Show “No recommendations yet.” |
| Pricing | `/app/pricing` | Show “Pricing details are not available yet.” |

## Implementation

- List Home, Recommendations, and Pricing in the embedded navigation, in that order.
- Remove the Additional page and the homepage’s demo product-generation UI and server action.
- Keep Shopify authentication, the sign-in entry route, and webhooks in place. This pass is limited to page structure and empty states.

## Verification

- Run lint, type checking, and a production build.
- In an authenticated Shopify Admin session, open each page through navigation and by direct URL. Confirm the headings, homepage links, and empty states, and verify that sign-in still reaches Home.
