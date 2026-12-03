import { formatPrice } from "./formatPrice";
import type { ChangeQuantity, PricingCartItems } from "./types";

export default function PricingCart({
  cart,
  changeQuantity,
}: {
  cart: PricingCartItems;
  changeQuantity: ChangeQuantity;
}) {
  const cartItems = Object.values(cart);
  const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const total = cartItems.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0,
  );

  return (
    <s-section slot="aside" heading="Cart">
      <s-badge slot="accessory">
        {itemCount} {itemCount === 1 ? "item" : "items"}
      </s-badge>
      {cartItems.length === 0 ? (
        <s-box background="subdued" padding="base" borderRadius="base">
          <s-stack gap="small" alignItems="center">
            <s-icon type="cart" />
            <s-text color="subdued">Your cart is empty.</s-text>
          </s-stack>
        </s-box>
      ) : (
        <s-stack gap="base">
          {cartItems.map((item) => (
            <s-stack key={item.id} gap="small">
              <s-text type="strong">{item.displayName}</s-text>
              <s-text color="subdued">
                {formatPrice(item.price, item.currencyCode)} each
              </s-text>
              <s-stack direction="inline" gap="small" alignItems="center">
                <s-button
                  icon="minus"
                  accessibilityLabel={`Decrease quantity of ${item.displayName}`}
                  onClick={() => changeQuantity(item, -1)}
                />
                <s-text>{item.quantity}</s-text>
                <s-button
                  icon="plus"
                  accessibilityLabel={`Increase quantity of ${item.displayName}`}
                  onClick={() => changeQuantity(item, 1)}
                />
                <s-button
                  variant="tertiary"
                  icon="delete"
                  accessibilityLabel={`Remove ${item.displayName}`}
                  onClick={() => changeQuantity(item, -item.quantity)}
                />
              </s-stack>
              <s-divider />
            </s-stack>
          ))}
          <s-box background="subdued" padding="base" borderRadius="base">
            <div role="status">
              <s-stack
                direction="inline"
                justifyContent="space-between"
                gap="small"
              >
                <s-text type="strong">Total</s-text>
                <s-text type="strong" fontVariantNumeric="tabular-nums">
                  {formatPrice(total, cartItems[0].currencyCode)}
                </s-text>
              </s-stack>
            </div>
          </s-box>
        </s-stack>
      )}
    </s-section>
  );
}
