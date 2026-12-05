import { useLoaderData, useNavigation, useSearchParams } from "react-router";
import { authenticate } from "../shopify.server";

const discountsQuery = `#graphql
  query MerchantDiscounts($first: Int, $last: Int, $after: String, $before: String) {
    discountNodes(first: $first, last: $last, after: $after, before: $before, sortKey: CREATED_AT, reverse: true) {
      pageInfo { hasPreviousPage hasNextPage startCursor endCursor }
      nodes {
        id
        discount {
          __typename
          ... on DiscountAutomaticApp { title status }
          ... on DiscountAutomaticBasic { title status summary }
          ... on DiscountAutomaticBxgy { title status summary }
          ... on DiscountAutomaticFreeShipping { title status summary }
          ... on DiscountCodeApp { title status codes(first: 1) { ...ExampleCode } }
          ... on DiscountCodeBasic { title status summary codes(first: 1) { ...ExampleCode } }
          ... on DiscountCodeBxgy { title status summary codes(first: 1) { ...ExampleCode } }
          ... on DiscountCodeFreeShipping { title status summary codes(first: 1) { ...ExampleCode } }
        }
      }
    }
  }

  fragment ExampleCode on DiscountRedeemCodeConnection {
    nodes { code }
    pageInfo { hasNextPage }
  }
`;

const statuses = {
  ACTIVE: { label: "Đang hoạt động", tone: "success" },
  SCHEDULED: { label: "Đã lên lịch", tone: "info" },
  EXPIRED: { label: "Đã hết hạn", tone: "neutral" },
};

const types = {
  App: "Ưu đãi từ ứng dụng",
  Basic: "Giảm giá sản phẩm hoặc đơn hàng",
  Bxgy: "Buy X Get Y",
  FreeShipping: "Miễn phí vận chuyển",
};

export async function loader({ request }) {
  const { admin, session } = await authenticate.admin(request);
  const discountsUrl = `https://${session.shop}/admin/discounts`;
  const params = new URL(request.url).searchParams;
  const before = params.get("before") || null;
  const after = before ? null : params.get("after") || null;

  try {
    const response = await admin.graphql(discountsQuery, {
      variables: { first: before ? null : 25, last: before ? 25 : null, before, after },
    });
    const { data, errors } = await response.json();
    if (!response.ok || errors?.length || !data?.discountNodes) {
      return { discountsUrl, error: listError(errors) };
    }
    return { discountsUrl, discounts: data.discountNodes };
  } catch (error) {
    if (error instanceof Response) throw error;
    return { discountsUrl, error: listError(error.body?.errors?.graphQLErrors) };
  }
}

function listError(errors) {
  if (errors?.some(({ extensions }) => extensions?.code === "ACCESS_DENIED")) {
    return "Shopify chưa cấp quyền đọc giảm giá cho app. Hãy duyệt quyền read_discounts khi cập nhật app.";
  }
  return "Chưa tải được danh sách giảm giá. Hãy tải lại trang để thử lại.";
}

export default function Discounts() {
  const { discounts, discountsUrl, error } = useLoaderData();
  const [params, setSearchParams] = useSearchParams();
  const loading = useNavigation().state !== "idle";
  const page = discounts?.pageInfo;
  const hasCursor = params.has("before") || params.has("after");

  function changePage(direction, cursor) {
    const next = new URLSearchParams(params);
    next.delete("before");
    next.delete("after");
    if (cursor) next.set(direction, cursor);
    setSearchParams(next);
  }

  return (
    <s-page heading="Giảm giá" inlineSize="large">
      <s-button slot="secondary-actions" href={discountsUrl} target="_blank">
        Mở Discounts trong Shopify
      </s-button>
      <s-section>
        {error ? (
          <s-banner tone="critical">{error}</s-banner>
        ) : discounts.nodes.length === 0 ? (
          <s-paragraph>{hasCursor ? "Trang này không còn ưu đãi." : "Cửa hàng chưa có ưu đãi giảm giá."}</s-paragraph>
        ) : (
          <s-table>
            <s-table-header-row>
              <s-table-header listSlot="primary">Ưu đãi</s-table-header>
              <s-table-header listSlot="secondary">Trạng thái</s-table-header>
              <s-table-header>Hình thức</s-table-header>
              <s-table-header>Loại</s-table-header>
            </s-table-header-row>
            <s-table-body>
              {discounts.nodes.map(({ id, discount }) => {
                const status = statuses[discount.status];
                const method = discount.__typename.startsWith("DiscountCode") ? "Mã giảm giá" : "Tự động";
                const type = discount.__typename.replace(/^Discount(?:Code|Automatic)/, "");
                const code = discount.codes?.nodes[0]?.code;
                const showCode = code && (code !== discount.title || discount.codes.pageInfo.hasNextPage);
                return (
                  <s-table-row key={id}>
                    <s-table-cell>
                      <s-stack gap="small-200">
                        <s-link href={`${discountsUrl}/${id.split("/").pop()}`} target="_blank">
                          {discount.title || "Ưu đãi giảm giá"}
                        </s-link>
                        {showCode && (
                          <s-text>{`Mã ${code}${discount.codes.pageInfo.hasNextPage ? " và các mã khác" : ""}`}</s-text>
                        )}
                        {discount.summary && <s-text color="subdued">{discount.summary}</s-text>}
                      </s-stack>
                    </s-table-cell>
                    <s-table-cell><s-badge tone={status?.tone}>{status?.label ?? discount.status}</s-badge></s-table-cell>
                    <s-table-cell>{method}</s-table-cell>
                    <s-table-cell>{types[type] ?? "Ưu đãi giảm giá"}</s-table-cell>
                  </s-table-row>
                );
              })}
            </s-table-body>
          </s-table>
        )}
        {discounts?.nodes.length === 0 && hasCursor && (
          <s-button disabled={loading} onClick={() => changePage()}>Về trang đầu</s-button>
        )}
        {(page?.hasPreviousPage || page?.hasNextPage) && (
          <s-stack direction="inline" gap="small">
            <s-button disabled={loading || !page.hasPreviousPage} onClick={() => changePage("before", page.startCursor)}>
              Trang trước
            </s-button>
            <s-button disabled={loading || !page.hasNextPage} onClick={() => changePage("after", page.endCursor)}>
              Trang tiếp
            </s-button>
          </s-stack>
        )}
      </s-section>
    </s-page>
  );
}
