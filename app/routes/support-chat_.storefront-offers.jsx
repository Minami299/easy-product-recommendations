import { loadStorefrontOffers } from "../discounts/storefront-offers.server";
import { authenticate } from "../shopify.server";

const headers = { "Cache-Control": "private, no-store" };

export async function loader({ request }) {
  const { admin, session } = await authenticate.public.appProxy(request);
  if (!admin || !session) return Response.json([], { status: 404, headers });

  const productId = new URL(request.url).searchParams.get("product_id");
  if (!/^[1-9]\d{0,19}$/.test(productId)) return Response.json([], { status: 400, headers });

  try {
    const offers = await loadStorefrontOffers(admin, session.shop, productId);
    return Response.json(offers, { headers });
  } catch (error) {
    if (error instanceof Response) throw error;
    return Response.json([], { status: 502, headers });
  }
}
