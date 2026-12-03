import { data } from "react-router";
import { imageTypes, maxImageBytes } from "./constants";
import { stageProductImage } from "./product-image.server";

export async function createProduct(admin, form) {
  const readText = (name) => {
    const value = form.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  const title = readText("title");
  const vendor = readText("vendor");
  const productType = readText("productType");
  const description = readText("description");
  const status = readText("status") || "DRAFT";
  const price = readText("price");
  const compareAtPrice = readText("compareAtPrice");
  const cost = readText("cost");
  const inventoryQuantities = [];
  const locationIds = new Set();
  for (const [key, value] of form.entries()) {
    if (!key.startsWith("quantity:") || value === "") continue;
    const locationId = key.slice("quantity:".length);
    if (
      !/^gid:\/\/shopify\/Location\/[1-9]\d*$/.test(locationId) ||
      locationIds.has(locationId) ||
      typeof value !== "string" ||
      !/^\d{1,10}$/.test(value) ||
      Number(value) > 2147483647
    ) {
      return data(
        { error: "Số lượng tại mỗi địa điểm phải là số nguyên không âm." },
        { status: 400 },
      );
    }
    locationIds.add(locationId);
    inventoryQuantities.push({
      locationId,
      name: "available",
      quantity: Number(value),
    });
  }
  const sku = readText("sku");
  const barcode = readText("barcode");
  const imageUrl = readText("imageUrl");
  const imageAlt = readText("imageAlt");
  const uploadedImage = form.get("imageFile");
  const imageFile =
    uploadedImage instanceof File && uploadedImage.name ? uploadedImage : null;
  const category = readText("category");
  const tags = [
    ...new Set(
      readText("tags")
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  ];
  const collections = [...new Set(form.getAll("collectionId"))];
  if (
    collections.length > 250 ||
    collections.some(
      (id) =>
        typeof id !== "string" ||
        !/^gid:\/\/shopify\/Collection\/[1-9]\d*$/.test(id),
    )
  ) {
    return data(
      { error: "Danh sách bộ sưu tập không hợp lệ." },
      { status: 400 },
    );
  }

  if (
    !title ||
    [title, vendor, productType].some((value) => value.length > 255)
  ) {
    return data(
      {
        error:
          "Enter a product name. Name, vendor and product type must be at most 255 characters.",
      },
      { status: 400 },
    );
  }
  if (!["DRAFT", "ACTIVE"].includes(status) || description.length > 5000) {
    return data(
      {
        error:
          "Choose a valid status and enter a description of at most 5,000 characters.",
      },
      { status: 400 },
    );
  }
  const money = /^\d{1,12}(?:\.\d{1,4})?$/;
  if (
    (price && !money.test(price)) ||
    (cost && !money.test(cost)) ||
    (compareAtPrice &&
      (!money.test(compareAtPrice) ||
        !price ||
        Number(compareAtPrice) <= Number(price)))
  ) {
    return data(
      {
        error:
          "Enter a non-negative price using a decimal point. Compare-at price must be greater than the price.",
      },
      { status: 400 },
    );
  }
  if (
    [sku, barcode, imageAlt, ...tags].some((value) => value.length > 255) ||
    tags.length > 250 ||
    (category &&
      !/^gid:\/\/shopify\/TaxonomyCategory\/[a-z0-9-]+$/.test(category))
  ) {
    return data(
      {
        error:
          "Kiểm tra độ dài thẻ, SKU, mã vạch, văn bản thay thế ảnh và ID danh mục Shopify.",
      },
      { status: 400 },
    );
  }
  if (
    imageFile &&
    (!imageTypes.includes(imageFile.type) ||
      imageFile.size === 0 ||
      imageFile.size > maxImageBytes)
  ) {
    return data(
      { error: "Chọn ảnh JPG, PNG, WebP hoặc GIF có dung lượng tối đa 10 MB." },
      { status: 400 },
    );
  }
  if (!imageFile && imageUrl) {
    try {
      const url = new URL(imageUrl);
      if (
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        imageUrl.length > 2048
      ) {
        throw new Error("Invalid image URL");
      }
    } catch {
      return data(
        { error: "Enter a public HTTPS image URL without credentials." },
        { status: 400 },
      );
    }
  }

  let imageSource = imageUrl;
  if (imageFile) {
    try {
      imageSource = await stageProductImage(admin, imageFile);
    } catch (error) {
      if (error instanceof Response) throw error;
      return data(
        {
          error:
            "Không tải được ảnh lên Shopify. Hãy thử lại hoặc dùng URL ảnh.",
        },
        { status: 502 },
      );
    }
  }

  const product = {
    title,
    status,
    ...(vendor && { vendor }),
    ...(productType && { productType }),
    ...(category && { category }),
    ...(tags.length && { tags }),
    ...(collections.length && { collections }),
    ...(imageSource && {
      files: [
        {
          originalSource: imageSource,
          contentType: "IMAGE",
          ...(imageAlt && { alt: imageAlt }),
        },
      ],
    }),
    productOptions: [{ name: "Title", values: [{ name: "Default Title" }] }],
    variants: [
      {
        optionValues: [{ optionName: "Title", name: "Default Title" }],
        ...(price && { price }),
        ...(compareAtPrice && { compareAtPrice }),
        ...(sku && { sku }),
        ...(barcode && { barcode }),
        taxable: form.get("taxable") === "yes",
        inventoryPolicy: "DENY",
        inventoryItem: {
          tracked: inventoryQuantities.length > 0,
          ...(cost && { cost }),
        },
        ...(inventoryQuantities.length && { inventoryQuantities }),
      },
    ],
    ...(description && {
      descriptionHtml: description
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replace(/\r?\n/g, "<br>"),
    }),
  };

  try {
    const response = await admin.graphql(
      `#graphql
      mutation HomeCreateProduct($product: ProductSetInput!) {
        productSet(input: $product, synchronous: true) {
          product { id title }
          userErrors { message }
        }
      }`,
      { variables: { product } },
    );
    const result = await response.json();
    const payload = result.data?.productSet;
    if (payload?.userErrors?.length) {
      return data(
        { error: payload.userErrors.map(({ message }) => message).join(" ") },
        { status: 422 },
      );
    }
    if (!response.ok || result.errors?.length || !payload?.product) {
      return data(
        {
          error:
            "Could not confirm product creation. Check Products before trying again.",
        },
        { status: 502 },
      );
    }
    return { product: payload.product };
  } catch (error) {
    if (error instanceof Response) throw error;
    return data(
      {
        error:
          "Could not confirm product creation. Check Products before trying again.",
      },
      { status: 502 },
    );
  }
}
