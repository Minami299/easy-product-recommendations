import { useAppBridge } from "@shopify/app-bridge-react";
import { imageTypes } from "../../products/constants";
import type {
  InventoryLocation,
  ProductCollection,
} from "../../products/catalog.types";
import styles from "./product-form.module.css";

export default function ProductFormFields({
  locations,
  collections,
  setCollections,
}: {
  locations: InventoryLocation[] | null;
  collections: ProductCollection[];
  setCollections: (collections: ProductCollection[]) => void;
}) {
  const shopify = useAppBridge();

  return (
    <div className={styles.layout}>
      <div className={styles.main}>
        <section className={styles.panel} aria-label="Nội dung sản phẩm">
          <s-heading>Nội dung sản phẩm</s-heading>
          <s-text-field label="Tiêu đề" name="title" maxLength={255} required />
          <s-text-area
            label="Mô tả"
            name="description"
            rows={5}
            maxLength={5000}
          />
          <s-text-field
            label="Danh mục Shopify"
            name="category"
            placeholder="gid://shopify/TaxonomyCategory/…"
          />
        </section>
        <section className={styles.panel} aria-label="Hình ảnh">
          <s-heading>Hình ảnh</s-heading>
          <label className={styles.filePicker}>
            <span>Chọn ảnh từ máy tính</span>
            <input type="file" name="imageFile" accept={imageTypes.join(",")} />
          </label>
          <s-paragraph>
            JPG, PNG, WebP hoặc GIF, tối đa 10 MB. Nếu chọn tệp, app sẽ dùng tệp
            đó.
          </s-paragraph>
        </section>
        <section className={styles.panel} aria-label="Giá">
          <s-heading>Giá </s-heading>
          <div className={styles.fields}>
            <s-text-field
              label="Giá bán"
              name="price"
              details="Theo đơn vị tiền tệ của shop."
            />
          </div>
          <label className={styles.toggle}>
            <input type="checkbox" name="taxable" value="yes" defaultChecked />{" "}
            Tính thuế
          </label>
        </section>
        <section className={styles.panel} aria-label="Hàng tồn kho">
          <s-heading>Hàng tồn kho</s-heading>
          <s-stack gap="small">
            {locations?.map((location) => (
              <div key={location.id} className={styles.location}>
                <label className={styles.quantity}>
                  <span>Số lượng tại {location.name}</span>
                  <input
                    type="number"
                    name={`quantity:${location.id}`}
                    min="0"
                    max="2147483647"
                    step="1"
                  />
                </label>
              </div>
            ))}
            {locations === null && (
              <s-banner tone="warning">
                Không tải được địa điểm tồn kho từ Shopify.
              </s-banner>
            )}
            {locations?.length === 0 && (
              <s-paragraph>
                Shop chưa có địa điểm kho đang hoạt động.
              </s-paragraph>
            )}
          </s-stack>
        </section>
      </div>
      <aside aria-label="Cài đặt sản phẩm">
        <section className={styles.settings}>
          <s-heading>Cài đặt sản phẩm</s-heading>
          <s-text-field label="Mã SKU" name="sku" maxLength={255} />
          <s-text-field label="Mã vạch" name="barcode" maxLength={255} />
          <s-select label="Trạng thái" name="status" value="DRAFT">
            <s-option value="DRAFT">Bản nháp</s-option>
            <s-option value="ACTIVE">Hoạt động</s-option>
          </s-select>
          <s-text-field
            label="Loại sản phẩm"
            name="productType"
            maxLength={255}
          />
          <s-text-field label="Nhà cung cấp" name="vendor" maxLength={255} />
          <s-button
            type="button"
            onClick={async () => {
              try {
                const selected = await shopify.resourcePicker({
                  type: "collection",
                  action: "select",
                  multiple: 250,
                  selectionIds: collections.map(({ id }) => ({ id })),
                });
                if (selected) setCollections(selected);
              } catch {
                shopify.toast.show("Không mở được bộ chọn bộ sưu tập.", {
                  isError: true,
                });
              }
            }}
          >
            Chọn bộ sưu tập
          </s-button>
          {collections.map(({ id, title }) => (
            <div className={styles.location} key={id}>
              <input type="hidden" name="collectionId" value={id} />
              <s-paragraph>{title}</s-paragraph>
            </div>
          ))}
          <s-text-field
            label="Thẻ"
            name="tags"
            details="Phân cách bằng dấu phẩy."
          />
        </section>
      </aside>
    </div>
  );
}
