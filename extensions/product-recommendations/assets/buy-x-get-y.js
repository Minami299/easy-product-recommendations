if (!customElements.get("epr-buy-x-get-y")) {
  customElements.define("epr-buy-x-get-y", class extends HTMLElement {
    connectedCallback() {
      if (this.initialized) return;
      this.initialized = true;
      this.offersReady = this.loadOffers();
    }

    async loadOffers() {
      const preview = this.querySelector("[data-preview]");
      const { proxyPath, productId, sourceVariants } = this.dataset;
      const dialog = this.querySelector("dialog");
      dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());

      try {
        const endpoint = new URL(`${proxyPath.replace(/\/+$/, "")}/storefront-offers`, location.origin);
        if (endpoint.origin !== location.origin) return;
        endpoint.searchParams.set("product_id", productId);
        const response = await fetch(endpoint);
        if (!response.ok) throw new Error("Could not read offers.");

        const availableSourceIds = sourceVariants.split(",");
        const offers = (await response.json()).filter(({ sourceVariantIds }) =>
          !sourceVariantIds || sourceVariantIds.some((id) => availableSourceIds.includes(id)),
        );
        const products = new Map();
        const cards = await Promise.all(offers.map(async (offer) => {
          const { id, handle, variantIds } = offer.reward;
          const url = `${window.Shopify.routes.root}products/${encodeURIComponent(handle)}`;
          if (!products.has(url)) {
            products.set(url, fetch(`${url}.js`).then((result) => result.ok ? result.json() : null).catch(() => null));
          }
          const product = await products.get(url);
          if (String(product?.id) !== id || product.requires_selling_plan) return null;
          const variant = product.variants.find((choice) =>
            choice.available && !choice.requires_selling_plan &&
            (!variantIds || variantIds.includes(String(choice.id))),
          );
          if (!variant) return null;

          const row = this.querySelector("[data-row-template]").content.cloneNode(true);
          const label = offer.code || `Ưu đãi tự động · ${product.title}`;
          row.querySelector("[data-offer-label]").textContent = offer.percentage === 1 ? label : product.title;
          if (offer.percentage !== 1) {
            renderOfferPrice(row, offer, variant, this.dataset.currency);
            enableRewardButton(row, offer, product.title, variant.id);
          }
          const button = row.querySelector("[data-details]");
          button.setAttribute("aria-label", `View detail – ${label}`);
          button.addEventListener("click", () => {
            dialog.querySelector("[data-dialog-content]").replaceChildren(this.makeDetails(offer, product, variant, url));
            dialog.showModal();
          });
          return { row, offer, variantId: String(variant.id) };
        }));

        const visible = cards.filter(Boolean);
        this.giftOffers = visible.filter(({ offer }) => offer.percentage === 1);
        if (!visible.length) return;
        this.querySelector("ul").replaceChildren(...visible.map(({ row }) => row));
        this.querySelector("section").hidden = false;
        if (preview) preview.hidden = true;
      } catch {
        if (preview) preview.textContent = "Chưa đọc được ưu đãi. Kiểm tra quyền đọc giảm giá và đường dẫn app proxy.";
      }
    }

    makeDetails(offer, product, variant, url) {
      const card = this.querySelector("[data-detail-template]").content.cloneNode(true);
      const link = card.querySelector("[data-product]");
      link.href = `${url}?variant=${encodeURIComponent(variant.id)}`;
      link.textContent = product.title;

      const image = card.querySelector("img");
      const imageUrl = variant.featured_image?.src || product.featured_image;
      if (imageUrl) {
        image.src = imageUrl;
        image.hidden = false;
      }

      const purchase = offer.buyQuantity
        ? `Mua ${offer.buyQuantity} × ${this.dataset.productTitle}`
        : `Mua các món đủ điều kiện với tổng giá trị từ ${formatMoney(offer.buyAmount, offer.shopCurrency)}`;
      const reward = getRewardText(offer);
      const sourceRestriction = offer.sourceVariantIds ? " Chỉ áp dụng cho biến thể đủ điều kiện của sản phẩm đang xem." : "";
      card.querySelector("[data-offer]").textContent = `${purchase} để ${reward}.${sourceRestriction}`;
      const variantLabel = card.querySelector("[data-variant]");
      variantLabel.hidden = variant.title === "Default Title";
      variantLabel.textContent = variant.title;

      renderOfferPrice(card, offer, variant, this.dataset.currency);
      if (offer.percentage !== 1) enableRewardButton(card, offer, product.title, variant.id);

      if (offer.code) {
        const code = card.querySelector("[data-code]");
        code.querySelector("strong").textContent = offer.code;
        code.hidden = false;
      }
      return card;
    }
  });
}

function enableRewardButton(container, offer, name, variantId) {
  const button = container.querySelector("[data-add-reward]");
  const status = container.querySelector("[data-reward-error]");
  if (offer.getQuantity > 1) button.textContent = `Add ${offer.getQuantity} to cart`;
  button.setAttribute("aria-label", `${button.textContent} – ${name}`);
  button.addEventListener("click", () => {
    button.dispatchEvent(new CustomEvent("epr:buy-x-get-y:add-reward", {
      bubbles: true,
      detail: { offer, variantId: String(variantId), status },
    }));
  });
  button.hidden = false;
}

function renderOfferPrice(container, offer, variant, currency) {
  if (offer.percentage === null && (
    offer.amount?.currencyCode !== currency || (!offer.amount.appliesOnEachItem && offer.getQuantity > 1)
  )) return;

  const price = container.querySelector("[data-price]");
  const formatter = new Intl.NumberFormat("vi", { style: "currency", currency });
  const units = 10 ** formatter.resolvedOptions().maximumFractionDigits;
  const regular = Math.round(variant.price * units / 100);
  const reduction = offer.percentage !== null ? regular * offer.percentage : Number(offer.amount.amount) * units;
  const discounted = Math.max(0, regular - Math.round(reduction)) / units;
  const unit = offer.getQuantity > 1 ? "/món" : "";
  price.querySelector("strong").textContent = `Còn ${formatter.format(discounted)}${unit}`;
  price.querySelector("del").textContent = formatter.format(regular / units);
  price.hidden = false;
}

function getRewardText({ percentage, amount, getQuantity }) {
  if (percentage === 1) return `nhận miễn phí ${getQuantity} món`;
  if (percentage !== null) {
    const value = new Intl.NumberFormat("vi", { style: "percent", maximumFractionDigits: 4 });
    return `giảm ${value.format(percentage)} cho ${getQuantity} món`;
  }
  const value = formatMoney(amount.amount, amount.currencyCode);
  return amount.appliesOnEachItem
    ? `giảm ${value} mỗi món cho ${getQuantity} món`
    : `giảm tổng cộng ${value} cho ${getQuantity} món`;
}

function formatMoney(amount, currency) {
  return new Intl.NumberFormat("vi", { style: "currency", currency }).format(amount);
}
