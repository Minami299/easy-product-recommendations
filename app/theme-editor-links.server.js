const appBlocks = [
  {
    handle: "buy_x_get_y",
    label: "Thêm Ưu đãi Buy X Get Y vào trang sản phẩm",
    template: "product",
    target: "mainSection",
  },
  {
    handle: "rated_recommendations",
    label: "Thêm Sản phẩm gợi ý vào trang sản phẩm",
    template: "product",
    target: "newAppsSection",
  },
  {
    handle: "star_rating",
    label: "Thêm Điểm sao vào thông tin sản phẩm",
    template: "product",
    target: "mainSection",
  },
  {
    handle: "advertising_video",
    label: "Thêm Video quảng cáo vào trang chủ",
    template: "index",
    target: "newAppsSection",
  },
];

const appEmbeds = [
  { handle: "buy_x_get_y_cart", label: "Bật tự động thêm quà Buy X Get Y" },
  { handle: "product_popup", label: "Bật Popup sản phẩm" },
  { handle: "support_chat", label: "Bật Chat với cửa hàng" },
  { handle: "back_to_top", label: "Bật Về đầu trang" },
];

export function getThemeEditorLinks(shop, apiKey) {
  const editorUrl = `https://${shop}/admin/themes/current/editor`;

  return [
    {
      heading: "App Blocks",
      links: appBlocks.map(({ handle, label, template, target }) => ({
        label,
        href: `${editorUrl}?template=${template}&addAppBlockId=${apiKey}/${handle}&target=${target}`,
      })),
    },
    {
      heading: "App Embeds",
      links: appEmbeds.map(({ handle, label }) => ({
        label,
        href: `${editorUrl}?context=apps&activateAppId=${apiKey}/${handle}`,
      })),
    },
  ];
}
