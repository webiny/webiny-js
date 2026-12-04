// The design system's focus ring (4px, primary-dimmed), shown on the control for a moment.
const HALO = "0 0 0 var(--ring-width-lg) var(--ring-color-primary-dimmed)";
const FADE = ".6s ease";
const FADE_MS = 600;

// Controls that take the cursor. The first one in the field gets focus and the halo.
const TEXT_CONTROL =
    "input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not(:disabled), textarea:not(:disabled), [contenteditable=true]";

// A field whose only control is a switch gets focus and the halo on the switch. A switch is so
// small that the halo alone is easy to miss, so its label turns the accent colour as well.
const SWITCH = "[role=switch]:not(:disabled)";

const LABEL_ACCENT = "var(--text-color-accent-primary)";

/**
 * Marks the control a "jump to field" landed on: focus, plus a halo that fades out after
 * `durationMs`. A field without one clear control (a reference, a file, a checkbox group) gets
 * its label in the accent colour instead.
 *
 * Returns a function that removes the cue at once.
 */
export function flashFocusTarget(field: HTMLElement, durationMs: number): () => void {
    const label = field.querySelector<HTMLElement>("label");
    const control = findControl(field);
    if (!control) {
        return label ? flashStyle(label, "color", LABEL_ACCENT, durationMs).cancel : () => {};
    }

    // `preventScroll`, so focus doesn't jump the page ahead of the smooth scroll.
    control.focus({ preventScroll: true });
    const flashes = [flashStyle(borderedBox(control, field), "box-shadow", HALO, durationMs)];
    if (label && control.matches(SWITCH)) {
        flashes.push(flashStyle(label, "color", LABEL_ACCENT, durationMs));
    }

    // Once the user moves on, the cue has done its job.
    const fadeOut = () => flashes.forEach(flash => flash.fadeOut());
    control.addEventListener("blur", fadeOut, { once: true });
    return () => {
        control.removeEventListener("blur", fadeOut);
        flashes.forEach(flash => flash.cancel());
    };
}

function findControl(field: HTMLElement) {
    const textControl = field.querySelector<HTMLElement>(TEXT_CONTROL);
    if (textControl) {
        return textControl;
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

function flashStyle(el: HTMLElement, property: string, value: string, durationMs: number) {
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
