// How long the field's position has to stay put before the scroll counts as finished.
const SETTLED_FRAMES = 3;
// The longest wait for a scroll to finish, in case something keeps moving the page.
const SETTLE_TIMEOUT_MS = 1200;

/**
 * Calls `callback` once `el` has stopped moving: when the smooth scroll that brings it into view
 * has finished, or at once if nothing scrolls. Returns a function that cancels the wait.
 *
 * It watches the element's position rather than a `scrollend` event, because the element can sit
 * in any scroll container, and no event fires when no scroll was needed.
 */
export function afterScrollSettles(el: HTMLElement, callback: () => void): () => void {
    let frame = 0;
    let lastTop = el.getBoundingClientRect().top;
    let stillFrames = 0;
    const started = performance.now();

    const check = () => {
        const top = el.getBoundingClientRect().top;
        stillFrames = top === lastTop ? stillFrames + 1 : 0;
        lastTop = top;
        if (stillFrames >= SETTLED_FRAMES || performance.now() - started > SETTLE_TIMEOUT_MS) {
            callback();
            return;
        }
        frame = window.requestAnimationFrame(check);
    };

    frame = window.requestAnimationFrame(check);
    return () => window.cancelAnimationFrame(frame);
}
