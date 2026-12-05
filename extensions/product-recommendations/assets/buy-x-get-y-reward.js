(() => {
  const rewardProperty = "_epr_bxgy_reward";
  const busyRewards = new Set();

  async function addDiscountedReward(offer, variantId, button, status, cartApi) {
    const { request, meetsPurchaseTerms, readCodes, removeOfferCode, showCart } = cartApi;
    const cart = await request("cart.js");
    if (!meetsPurchaseTerms(offer, cart)) {
      status.textContent = "Hãy thêm sản phẩm chính vào giỏ để đáp ứng điều kiện của ưu đãi.";
      status.hidden = false;
      return;
    }

    const matchesCode = (entry) => entry.code.toLowerCase() === offer.code?.toLowerCase();
    const codes = offer.code ? await readCodes(cart) : [];
    if (!codes || codes.some((entry) => entry.applicable && !matchesCode(entry))) {
      status.textContent = codes
        ? "Mã ưu đãi trong giỏ có thể xung đột với mức giảm này."
        : "Chưa kiểm tra được mã giảm giá hiện có trong giỏ.";
      status.hidden = false;
      return;
    }

    const marker = crypto.randomUUID();
    const newCode = offer.code && !codes.some(matchesCode) ? offer.code : null;
    let attemptedCode = false;
    try {
      await request("cart/add.js", { items: [{
        id: variantId, quantity: offer.getQuantity, properties: { [rewardProperty]: marker },
      }] });
      if (newCode) {
        attemptedCode = true;
        await request("cart/update.js", { discount: [...codes.map(({ code }) => code), newCode].join(",") });
      }
    } catch {
      // Shopify can add a partial quantity even when the request returns an error.
    }

    const updated = await request("cart.js");
    const lines = updated.items.filter((line) => line.properties?.[rewardProperty] === marker);
    const quantity = lines.reduce((sum, line) => sum + line.quantity, 0);
    const regular = lines.reduce((sum, line) => sum + line.original_line_price, 0);
    const final = lines.reduce((sum, line) => sum + line.final_line_price, 0);
    const currencyPlaces = new Intl.NumberFormat("vi", { style: "currency", currency: updated.currency })
      .resolvedOptions().maximumFractionDigits;
    const unit = 100 / 10 ** currencyPlaces;
    const saving = offer.percentage !== null ? regular * offer.percentage
      : offer.amount.currencyCode === updated.currency
        ? Number(offer.amount.amount) * 100 * (offer.amount.appliesOnEachItem ? offer.getQuantity : 1)
        : unit;
    const minimumSaving = Math.floor(Math.min(regular, saving) / unit) * unit;
    const codeApplied = !offer.code || (await readCodes(updated).catch(() => null))
      ?.some((entry) => entry.applicable && matchesCode(entry));
    if (quantity === offer.getQuantity && final < regular && regular - final >= minimumSaving && codeApplied) {
      await showCart(button, status);
      return;
    }

    if (lines.length) await request("cart/update.js", { updates: Object.fromEntries(lines.map(({ key }) => [key, 0])) });
    if (attemptedCode) await removeOfferCode(newCode, await request("cart.js"));
    status.textContent = "Shopify chưa áp dụng được mức giảm này. Hãy kiểm tra điều kiện hoặc mã trong giỏ.";
    status.hidden = false;
  }

  document.addEventListener("epr:buy-x-get-y:add-reward", (event) => {
    const { offer, variantId, status } = event.detail;
    const cartApi = window.eprBuyXGetYCart;
    if (!cartApi) return;
    const button = event.target;
    const key = `${offer.id}:${variantId}`;
    if (offer.percentage === 1 || busyRewards.has(key)) return;

    busyRewards.add(key);
    button.disabled = true;
    status.hidden = true;
    cartApi.queue(() => addDiscountedReward(offer, variantId, button, status, cartApi)).catch(() => {
      status.textContent = "Chưa xác nhận được cập nhật. Hãy kiểm tra giỏ hàng trước khi thử lại.";
      status.hidden = false;
    }).finally(() => {
      busyRewards.delete(key);
      button.disabled = false;
    });
  });
})();
