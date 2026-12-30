export interface IBox {
    left: number;
    top: number;
    right: number;
    bottom: number;
}

/** The part of `wrapper` where `inner` is visible: an element that scrolls or clips cuts off the rest. */
export const visibleBox = (wrapper: HTMLElement, inner: HTMLElement | null): IBox => {
    let { left, top, right, bottom } = wrapper.getBoundingClientRect();
    for (let el = inner; el && el !== wrapper; el = el.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(el);
        if ((overflowX || "visible") === "visible" && (overflowY || "visible") === "visible") {
            continue;
        }
        const clip = el.getBoundingClientRect();
        const clipLeft = clip.left + el.clientLeft;
        const clipTop = clip.top + el.clientTop;
        left = Math.max(left, clipLeft);
        top = Math.max(top, clipTop);
        right = Math.min(right, clipLeft + el.clientWidth);
        bottom = Math.min(bottom, clipTop + el.clientHeight);
    }
    return { left, top, right: Math.max(left, right), bottom: Math.max(top, bottom) };
};
