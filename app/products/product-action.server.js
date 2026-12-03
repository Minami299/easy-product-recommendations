import { data } from "react-router";
import { authenticate } from "../shopify.server";
import { maxImageBytes, statuses } from "./constants";
import { createProduct } from "./create-product.server";

const maxProductFormBytes = maxImageBytes + 1024 * 1024;

async function changeProduct(admin, form, intent) {
  const id = form.get("productId");
  if (
    typeof id !== "string" ||
    !/^gid:\/\/shopify\/Product\/[1-9]\d*$/.test(id)
  ) {
    return data({ error: "ID sản phẩm không hợp lệ." }, { status: 400 });
  }

  const deleting = intent === "delete";
  const input = { id };
  if (!deleting) {
    for (const key of ["title", "vendor", "productType"]) {
      const value = form.get(key);
      if (typeof value !== "string" || value.trim().length > 255) {
        return data(
          { error: "Kiểm tra tên, nhà cung cấp và loại sản phẩm." },
          { status: 400 },
        );
      }
      input[key] = value.trim();
    }
    const status = form.get("status");
    if (
      !input.title ||
      typeof status !== "string" ||
      !Object.hasOwn(statuses, status.toLowerCase()) ||
      status !== status.toUpperCase()
    ) {
      return data(
        { error: "Hãy nhập tên và chọn trạng thái hợp lệ." },
        { status: 400 },
      );
    }
    input.status = status;
  }

  try {
    const query = deleting
      ? `#graphql
        mutation HomeDeleteProduct($input: ProductDeleteInput!) {
          change: productDelete(input: $input) {
            deletedProductId
            userErrors { message }
          }
        }`
      : `#graphql
        mutation HomeUpdateProduct($input: ProductUpdateInput!) {
          change: productUpdate(product: $input) {
            product { id }
            userErrors { message }
          }
        }`;
    const response = await admin.graphql(query, { variables: { input } });
    const result = await response.json();
    const payload = result.data?.change;
    if (payload?.userErrors?.length) {
      return data(
        { error: payload.userErrors.map(({ message }) => message).join(" ") },
        { status: 422 },
      );
    }
    if (
      !response.ok ||
      result.errors?.length ||
      (deleting ? payload?.deletedProductId : payload?.product?.id) !== id
    ) {
      throw new Error("Shopify did not confirm the product change.");
    }
    return { message: deleting ? "Đã xóa sản phẩm." : "Đã cập nhật sản phẩm." };
  } catch (error) {
    if (error instanceof Response) throw error;
    return data(
      {
        error:
          "Không xác nhận được thao tác. Hãy kiểm tra danh sách sản phẩm trước khi thử lại.",
      },
      { status: 502 },
    );
  }
}

export async function productAction({ request }) {
  const { admin } = await authenticate.admin(request);
  let form;
  let bytes = 0;
  let tooLarge = false;
  try {
    const body = request.body?.pipeThrough(
      new TransformStream({
        transform(chunk, controller) {
          bytes += chunk.byteLength;
          tooLarge = bytes > maxProductFormBytes;
          if (tooLarge) {
            controller.error(
              new Error("Product form exceeded the upload limit."),
            );
            return;
          }
          controller.enqueue(chunk);
        },
      }),
    );
    form = await new Response(body, { headers: request.headers }).formData();
  } catch {
    return tooLarge
      ? data(
          { error: "Ảnh tải lên phải có dung lượng tối đa 10 MB." },
          { status: 413 },
        )
      : data({ error: "Không đọc được dữ liệu sản phẩm." }, { status: 400 });
  }
  const intent = form.get("intent");
  if (intent === "update" || intent === "delete")
    return changeProduct(admin, form, intent);
  if (intent !== null)
    return data({ error: "Thao tác không hợp lệ." }, { status: 400 });

  return createProduct(admin, form);
}
