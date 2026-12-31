/*
 * Views size themselves with `h-main-content`, which is the window minus the header. While the
 * banner bar shows, they have to lose its height too, or every page scrolls by exactly that much.
 * The bar is always `--spacing-banner` tall, so plain CSS can do it. For the element that has
 * `BannerBar` as its direct child and holds the views.
 *
 * TODO: Temporary. The real fix is for views to fill `main` instead of computing their own height
 * from the window: make the Layout's wrapper a full-height column and `main` `flex-1 min-h-0`, then
 * move the ~13 views that use `h-main-content` to `h-full`. That also lets the bar wrap its text.
 */
export const MAKE_ROOM_FOR_BANNER =
    "has-[>[data-admin-banner]]:[--spacing-main-content:calc(100vh_-_var(--spacing-header)_-_var(--spacing-banner))]";
