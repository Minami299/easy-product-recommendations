import { useEffect, useRef } from "react";
import type { ComponentRef } from "react";
import type { FetcherWithComponents } from "react-router";
import type { ProductSelection } from "../../products/catalog.types";

type Props = {
  mutation: FetcherWithComponents<{ message?: string; error?: string }>;
  selection: ProductSelection | null;
};

export default function ProductActionModal({ mutation, selection }: Props) {
  const actionModal = useRef<ComponentRef<"s-modal">>(null);
  const actionForm = useRef<HTMLFormElement>(null);
  const saving = mutation.state !== "idle";
  const message = mutation.data?.message;
  const deleting = selection?.intent === "delete";

  useEffect(() => {
    if (selection) actionModal.current?.showOverlay();
  }, [selection]);

  useEffect(() => {
    if (message && !saving) actionModal.current?.hideOverlay();
  }, [message, saving]);

  return (
    <>
      {message && !saving && <s-banner tone="success">{message}</s-banner>}
      <s-modal
        id="product-action-modal"
        heading={deleting ? "Xóa sản phẩm" : "Sửa sản phẩm"}
        ref={actionModal}
      >
        {selection && (
          <mutation.Form
            method="post"
            ref={actionForm}
            key={selection.revision}
          >
            <input type="hidden" name="intent" value={selection.intent} />
            <input
              type="hidden"
              name="productId"
              value={selection.product.id}
            />
            <s-stack gap="base">
              {mutation.data?.error && (
                <s-banner tone="critical">{mutation.data.error}</s-banner>
              )}
              {deleting ? (
                <s-paragraph>
                  Xóa vĩnh viễn <strong>{selection.product.title}</strong> khỏi
                  Shopify? Thao tác này không thể hoàn tác.
                </s-paragraph>
              ) : (
                <>
                  <s-text-field
                    label="Tiêu đề"
                    name="title"
                    value={selection.product.title}
                    maxLength={255}
                    required
                  />
                  <s-text-field
                    label="Nhà cung cấp"
                    name="vendor"
                    value={selection.product.vendor}
                    maxLength={255}
                  />
                  <s-text-field
                    label="Loại sản phẩm"
                    name="productType"
                    value={selection.product.productType}
                    maxLength={255}
                  />
                  <s-select
                    label="Trạng thái"
                    name="status"
                    value={selection.product.status}
                  >
                    <s-option value="ACTIVE">Hoạt động</s-option>
                    <s-option value="DRAFT">Bản nháp</s-option>
                    <s-option value="ARCHIVED">Đã lưu trữ</s-option>
                    <s-option value="UNLISTED">Ẩn khỏi danh sách</s-option>
                  </s-select>
                </>
              )}
            </s-stack>
          </mutation.Form>
        )}
        <s-button
          slot="secondary-actions"
          commandFor="product-action-modal"
          command="--hide"
          disabled={saving || undefined}
        >
          Hủy
        </s-button>
        <s-button
          slot="primary-action"
          variant="primary"
          tone={deleting ? "critical" : undefined}
          loading={saving || undefined}
          disabled={!selection || saving || undefined}
          onClick={() => actionForm.current?.requestSubmit()}
        >
          {deleting ? "Xác nhận xóa" : "Lưu thay đổi"}
        </s-button>
      </s-modal>
    </>
  );
}
