(() => {
  if (window.eprBuyXGetYCart) return;
  const root = window.Shopify.routes.root;
  const cartPath = `${root}cart`;
  const giftProperty = "_epr_bxgy_gift";
  const busyForms = new WeakSet();
  const nativeSubmissions = new WeakSet();
  let pending = Promise.resolve();

  async function request(path, body) {
    const options = body instanceof FormData
      ? { method: "POST", body }
      : body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
        : { cache: "no-store" };
    const response = await fetch(`${root}${path}`, options);
    const result = await response.json();
    if (!response.ok || result.status) throw new Error(result.description || "Cart request failed.");
    return result;
  }

  function queue(operation) {
    const next = pending.then(operation);
    pending = next.catch(() => {});
    return next;
  }

  function isEligible({ offer, variantId }, cart, parent) {
    if (String(parent.variant_id) === variantId ||
      (offer.sourceVariantIds && !offer.sourceVariantIds.includes(String(parent.variant_id)))) return false;

    return meetsPurchaseTerms(offer, cart);
  }

  function meetsPurchaseTerms(offer, cart) {
    const lines = cart.items.filter((line) => !line.properties?.[giftProperty] && !line.selling_plan_allocation &&
      offer.purchases.some(({ id, variantIds }) => String(line.product_id) === id &&
        (!variantIds || variantIds.includes(String(line.variant_id)))));
    if (offer.buyQuantity) return lines.reduce((sum, line) => sum + line.quantity, 0) >= offer.buyQuantity;
    return cart.currency === offer.shopCurrency &&
      lines.reduce((sum, line) => sum + line.original_line_price, 0) >= Math.round(Number(offer.buyAmount) * 100);
  }

  async function readCodes(cart) {
    if (Array.isArray(cart.discount_codes)) {
      return cart.discount_codes.map((entry) => typeof entry === "string" ? { code: entry, applicable: true } : entry);
    }
    if (!window.Shopify.actions?.getCart) return null;
    const result = await window.Shopify.actions.getCart();
    if (result.cart === null) return [];
    return result.cart?.discountCodes ?? null;
  }

  async function removeOfferCode(code, cart) {
    const currentCodes = await readCodes(cart);
    if (!currentCodes) return;
    const remaining = currentCodes.filter((entry) => entry.code.toLowerCase() !== code.toLowerCase());
    if (remaining.length !== currentCodes.length) {
      await request("cart/update.js", { discount: remaining.map((entry) => entry.code).join(",") });
    }
  }

  async function addGift(block, parentKey) {
    const cart = await request("cart.js");
    const parent = cart.items.find(({ key }) => key === parentKey);
    if (!parent || cart.items.some((line) => line.properties?.[giftProperty])) return;

    const codes = await readCodes(cart).catch(() => null);
    const candidates = block.giftOffers.filter((candidate) => {
      const { offer, variantId } = candidate;
      const matchesCode = (entry) => entry.code.toLowerCase() === offer.code?.toLowerCase();
      return isEligible(candidate, cart, parent) &&
        !cart.items.some((line) => String(line.variant_id) === variantId && !line.selling_plan_allocation) &&
        (!offer.code || (codes && codes.every((entry) => !entry.applicable || matchesCode(entry))));
    });
    // When codes compete, prefer the spend-based promotion only once its minimum is met.
    const candidate = candidates.find(({ offer }) => offer.buyAmount) ?? candidates[0];
    if (!candidate) return;

    const { offer, variantId } = candidate;
    const marker = crypto.randomUUID();
    const newCode = offer.code && !codes.some(({ code }) => code.toLowerCase() === offer.code.toLowerCase()) ? offer.code : null;
    let attemptedCode = false;
    try {
      await request("cart/add.js", { items: [{
        id: variantId,
        quantity: offer.getQuantity,
        parent_line_key: parentKey,
        properties: { [giftProperty]: marker },
      }] });
      if (newCode) {
        attemptedCode = true;
        await request("cart/update.js", { discount: [...codes.map(({ code }) => code), newCode].join(",") });
      }
    } catch {
      // A failed add can still have inserted a line. Check and clean up before opening the cart.
    } finally {
      const updated = await request("cart.js");
      const gifts = updated.items.filter((line) => line.properties?.[giftProperty] === marker);
      const confirmed = gifts.length > 0 && gifts.every((line) =>
        line.final_line_price === 0 && updated.items.some((parentLine) => parentLine.key === line.parent_relationship?.parent_key));
      if (!confirmed) {
        const updates = Object.fromEntries(gifts.map(({ key }) => [key, 0]));
        if (gifts.length) await request("cart/update.js", { updates });
        if (attemptedCode) await removeOfferCode(newCode, await request("cart.js"));
      }
    }
  }

  async function showCart(trigger, status) {
    const drawer = document.querySelector("cart-drawer");
    try {
      const sections = drawer?.getSectionsToRender?.().map(({ id }) => id);
      if (sections?.length && drawer.renderContents) {
        const cart = await request("cart/update.js", { sections, sections_url: location.pathname });
        if (sections.every((id) => cart.sections?.[id])) {
          const dialog = trigger?.closest("dialog");
          if (dialog?.open) dialog.close();
          drawer.setActiveElement?.(dialog ? document.activeElement : trigger);
          drawer.renderContents(cart);
          drawer.classList.remove("is-empty");
          return;
        }
      }
    } catch {
      // The cart was already updated even if the theme cannot display its drawer.
    }
    status.textContent = "Đã thêm vào giỏ hàng.";
    status.hidden = false;
  }

  window.eprBuyXGetYCart = { request, queue, meetsPurchaseTerms, readCodes, removeOfferCode, showCart };

  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || event.defaultPrevented || form.method !== "post") return;
    if (nativeSubmissions.has(form)) return;
    const action = new URL(form.action);
    if (action.origin !== location.origin) return;
    if (action.pathname === cartPath && event.submitter?.name === "checkout") {
      event.preventDefault();
      if (busyForms.has(form)) return;
      busyForms.add(form);
      queue(removePaidGifts).then(() => continueSubmission(form, event.submitter)).catch(showCartError).finally(() => busyForms.delete(form));
      return;
    }
    if (!/\/cart\/add(?:\.js)?$/.test(action.pathname)) return;
    if (event.submitter?.closest('shopify-accelerated-checkout, [data-shopify="payment-button"]')) return;

    const data = new FormData(form);
    const variantId = data.get("id");
    if (!/^[1-9]\d*$/.test(variantId) || data.get("selling_plan") || Array.from(data.keys()).some((key) => key.startsWith("items["))) return;
    const block = Array.from(document.querySelectorAll("epr-buy-x-get-y")).find((element) =>
      (element.giftOffers?.length || (element.offersReady && !element.giftOffers)) &&
      element.dataset.sourceVariants.split(",").includes(variantId));
    if (!block) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    if (busyForms.has(form)) return;
    busyForms.add(form);
    const status = block.querySelector("[data-gift-error]");
    status.hidden = true;
    const submitter = event.submitter;
    if (submitter) submitter.disabled = true;

    queue(async () => {
      await block.offersReady;
      if (!block.giftOffers?.length) {
        if (submitter) submitter.disabled = false;
        continueSubmission(form, submitter);
        return;
      }
      const parent = await request("cart/add.js", data);
      await addGift(block, parent.key);
      await showCart(submitter, status);
    }).catch(() => {
      status.textContent = "Chưa xác nhận được cập nhật. Hãy kiểm tra giỏ hàng trước khi thử lại.";
      status.hidden = false;
    }).finally(() => {
      busyForms.delete(form);
      if (submitter) submitter.disabled = false;
    });
  }, true);

  function continueSubmission(form, submitter) {
    nativeSubmissions.add(form);
    try {
      form.requestSubmit(submitter || undefined);
    } finally {
      nativeSubmissions.delete(form);
    }
  }

  async function removePaidGifts() {
    const cart = await request("cart.js");
    const invalid = cart.items.filter((line) => line.properties?.[giftProperty] && line.final_line_price !== 0);
    if (!invalid.length) return false;
    await request("cart/update.js", { updates: Object.fromEntries(invalid.map(({ key }) => [key, 0])) });
    return true;
  }

  function showCartError() {
    const status = document.querySelector("[data-epr-gift-cart-error]");
    if (status) {
      status.textContent = "Chưa kiểm tra được quà tặng. Hãy kiểm tra giá trong giỏ trước khi thanh toán.";
      status.hidden = false;
    }
  }

  function checkGifts() {
    queue(removePaidGifts).then((changed) => {
      if (changed && location.pathname === cartPath) location.reload();
    }).catch(showCartError);
  }

  for (const eventName of ["shopify:cart:lines-update", "shopify:cart:discount-update"]) {
    document.addEventListener(eventName, (event) => {
      event.promise?.then((result) => {
        if (!result?.userErrors?.length) checkGifts();
      }).catch(() => {});
    });
  }
  // Older Dawn versions only publish their theme event after a quantity update.
  window.subscribe?.("cart-update", ({ source, cartData }) => {
    if (source === "cart-items" && cartData?.items?.some((line) =>
      line.properties?.[giftProperty] && line.final_line_price !== 0)) checkGifts();
  });
  if (location.pathname === cartPath) checkGifts();
})();
