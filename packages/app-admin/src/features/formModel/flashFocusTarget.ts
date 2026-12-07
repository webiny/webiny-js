// The design system's focus ring (4px, primary-dimmed), shown on the control for a moment.
const HALO = "0 0 0 var(--ring-width-lg) var(--ring-color-primary-dimmed)";
const FADE = ".6s ease";
const FADE_MS = 600;

// The halo grows past its resting width and back, twice, as it appears. A still ring is easy to
// miss on a busy form; movement is what the eye picks up.
const PULSE_PX = [0, 10, 4, 10, 4];
const PULSE_MS = 900;

// Controls that take the cursor. The first one in the field gets focus and the halo.
const TEXT_CONTROL =
    "input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not(:disabled), textarea:not(:disabled), [contenteditable=true]";

// A select. Its trigger is a button that draws the field's box.
const COMBOBOX = "[role=combobox]:not(:disabled)";

// A field whose only control is a switch gets focus and the halo on the switch.
const SWITCH = "[role=switch]:not(:disabled)";

const LABEL_ACCENT = "var(--text-color-accent-primary)";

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

/**
 * Marks the control a "jump to field" landed on: focus, a halo that pulses in and fades out after
 * `durationMs`, and the field's label in the accent colour. A field without one clear control (a
 * reference, a file, a checkbox group) gets only the label colour.
 *
 * Returns a function that removes the cue at once.
 */
export function flashFocusTarget(field: HTMLElement, durationMs: number): () => void {
    const label = field.querySelector<HTMLElement>("label");
    const flashes: Flash[] = [];
    if (label) {
        flashes.push(flashStyle(label, "color", LABEL_ACCENT, durationMs));
    }

    const control = findControl(field);
    if (!control) {
        return () => flashes.forEach(flash => flash.cancel());
    }

    // `preventScroll`, so focus doesn't move the page the scroll has just settled.
    control.focus({ preventScroll: true });
    const box = borderedBox(control, field);
    flashes.push(flashStyle(box, "box-shadow", HALO, durationMs));
    const pulse = pulseHalo(box);

    // Once the user moves on, the cue has done its job.
    const fadeOut = () => {
        pulse?.cancel();
        flashes.forEach(flash => flash.fadeOut());
    };
    control.addEventListener("blur", fadeOut, { once: true });
    return () => {
        control.removeEventListener("blur", fadeOut);
        pulse?.cancel();
        flashes.forEach(flash => flash.cancel());
    };
}

function findControl(field: HTMLElement) {
    const control = field.querySelector<HTMLElement>(`${TEXT_CONTROL}, ${COMBOBOX}`);
    if (control) {
        return control;
    }
    const switches = field.querySelectorAll<HTMLElement>(SWITCH);
    return switches.length === 1 ? switches[0] : null;
}

// The element that draws the control's border. For an input that is a wrapper around the
// `<input>`, so the halo hugs the box the user sees.
function borderedBox(control: HTMLElement, field: HTMLElement) {
    let el: HTMLElement | null = control;
    while (el && el !== field) {
        if (parseFloat(getComputedStyle(el).borderTopWidth) > 0) {
            return el;
        }
        el = el.parentElement;
    }
    return control;
}

// Runs over the halo `flashStyle` sets, and leaves it at its resting width when done. The colour is
// read from the element, because an animation does not interpolate between `var()` values. Skipped
// when the user asked the OS for less motion: the halo and the label still show.
function pulseHalo(el: HTMLElement): Animation | null {
    if (typeof el.animate !== "function") {
        return null;
    }
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        return null;
    }
    const color = getComputedStyle(el).getPropertyValue("--ring-color-primary-dimmed").trim();
    if (!color) {
        return null;
    }
    return el.animate(
        PULSE_PX.map(px => ({ boxShadow: `0 0 0 ${px}px ${color}` })),
        { duration: PULSE_MS, easing: "ease-in-out" }
    );
}

interface Flash {
    fadeOut: () => void;
    cancel: () => void;
}

function flashStyle(el: HTMLElement, property: string, value: string, durationMs: number): Flash {
    const previousValue = el.style.getPropertyValue(property);
    const previousTransition = el.style.transition;
    let fadeTimer: number | undefined;

    el.style.transition = `${property} ${FADE}`;
    el.style.setProperty(property, value);

    const fadeOut = () => {
        window.clearTimeout(holdTimer);
        if (fadeTimer !== undefined) {
            return;
        }
        el.style.setProperty(property, previousValue);
        fadeTimer = window.setTimeout(() => {
            el.style.transition = previousTransition;
        }, FADE_MS);
    };

    const holdTimer = window.setTimeout(fadeOut, durationMs);

    const cancel = () => {
        window.clearTimeout(holdTimer);
        window.clearTimeout(fadeTimer);
        el.style.setProperty(property, previousValue);
        el.style.transition = previousTransition;
    };

    return { fadeOut, cancel };
}
