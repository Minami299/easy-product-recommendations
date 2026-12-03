import { useEffect, useRef, useState } from "react";
import type { ComponentRef } from "react";
import { useFetcher } from "react-router";
import type {
  InventoryLocation,
  ProductCollection,
} from "../../products/catalog.types";
import ProductFormFields from "./ProductFormFields";

export default function AddProduct({
  locations,
}: {
  locations: InventoryLocation[] | null;
}) {
  const fetcher = useFetcher<{
    product?: { id: string; title: string };
    error?: string;
  }>();
  const modal = useRef<ComponentRef<"s-modal">>(null);
  const form = useRef<HTMLFormElement>(null);
  const [collections, setCollections] = useState<ProductCollection[]>([]);
  const busy = fetcher.state !== "idle";
  const created = fetcher.data?.product;

  useEffect(() => {
    if (created && !busy) {
      modal.current?.hideOverlay();
      setCollections([]);
    }
  }, [created, busy]);

  return (
    <s-stack gap="base">
      <s-stack direction="inline" justifyContent="end">
        <s-button
          variant="primary"
          commandFor="add-product-modal"
          command="--show"
        >
          Thêm sản phẩm
        </s-button>
      </s-stack>
      {created && !busy && (
        <s-banner tone="success">Đã tạo sản phẩm {created.title}</s-banner>
      )}
      <s-modal
        id="add-product-modal"
        heading="Thêm sản phẩm"
        size="large-100"
        ref={modal}
      >
        <fetcher.Form
          method="post"
          encType="multipart/form-data"
          ref={form}
          key={created?.id}
        >
          <s-stack gap="base">
            {fetcher.data?.error && (
              <s-banner tone="critical">{fetcher.data.error}</s-banner>
            )}
            <ProductFormFields
              locations={locations}
              collections={collections}
              setCollections={setCollections}
            />
          </s-stack>
        </fetcher.Form>
        <s-button
          slot="secondary-actions"
          commandFor="add-product-modal"
          command="--hide"
          disabled={busy}
        >
          Hủy
        </s-button>
        <s-button
          slot="primary-action"
          variant="primary"
          loading={busy}
          disabled={busy}
          onClick={() => form.current?.requestSubmit()}
        >
          Tạo sản phẩm
        </s-button>
      </s-modal>
    </s-stack>
  );
}
