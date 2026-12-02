let pageScroller;

// Một số theme desktop cuộn vùng nội dung chính bên trong trang.
document.addEventListener(
  "scroll",
  (event) => {
    const target = event.target;
    const main = document.querySelector("main, [role='main']");
    if (target instanceof HTMLElement && main && target.contains(main) && target.scrollTop > 0) {
      pageScroller = target;
    }
  },
  true,
);

document.addEventListener(
  "click",
  (event) => {
    if (!event.target.closest?.("[data-back-to-top]")) return;

    // Xử lý trước các trình xử lý liên kết neo của theme.
    event.preventDefault();
    event.stopPropagation();
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const scroller =
      window.scrollY === 0 && pageScroller?.isConnected && pageScroller.scrollTop > 0
        ? pageScroller
        : window;
    scroller.scrollTo({
      top: 0,
      left: 0,
      behavior: reduceMotion ? "instant" : "smooth",
    });
  },
  true,
);
