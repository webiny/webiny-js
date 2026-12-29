type TextInput = HTMLInputElement | HTMLTextAreaElement;

/** Input types that draw their value as text. Others, like `color`, have a value but no text. */
const TEXT_INPUT_TYPES = ["text", "search", "url", "tel", "email"];

/** The styles that decide where each letter of an input is. */
const TEXT_STYLES = [
    "fontFamily",
    "fontSize",
    "fontStyle",
    "fontWeight",
    "fontVariant",
    "fontFeatureSettings",
    "letterSpacing",
    "wordSpacing",
    "lineHeight",
    "textAlign",
    "textIndent",
    "textTransform",
    "tabSize",
    "direction",
    "paddingTop",
    "paddingRight",
    "paddingBottom",
    "paddingLeft"
] as const;

/** Space kept before the first change when a long line is scrolled to it. */
const MARK_MARGIN = 24;

/** The input in `wrapper` that shows `text`, or `null` when none does. */
export const matchingInput = (wrapper: HTMLElement, text: string): TextInput | null => {
    for (const input of wrapper.querySelectorAll<TextInput>("input, textarea")) {
        const showsText =
            input instanceof HTMLTextAreaElement || TEXT_INPUT_TYPES.includes(input.type);
        if (showsText && input.value === text) {
            return input;
        }
    }
    return null;
};

/** Puts `layer` exactly over the text of `input`, scrolled the same. */
export const placeLayer = (wrapper: HTMLElement, input: TextInput, layer: HTMLElement): void => {
    const styles = getComputedStyle(input);
    for (const name of TEXT_STYLES) {
        layer.style[name] = styles[name];
    }
    layer.style.boxSizing = "border-box";
    layer.style.width = `${input.clientWidth}px`;

    if (input instanceof HTMLTextAreaElement) {
        layer.style.whiteSpace = "pre-wrap";
        layer.style.overflowWrap = "break-word";
        /*
         * As tall as its text, so every change is on screen. The baseline takes no input, so its
         * textarea could not be scrolled.
         */
        layer.style.height = "auto";
        const borders = input.offsetHeight - input.clientHeight;
        const minHeight = `max(80px, ${layer.scrollHeight + borders}px)`;
        if (input.style.minHeight !== minHeight) {
            input.style.minHeight = minHeight;
        }
    } else {
        layer.style.whiteSpace = "pre";
        // An input centres its line, whatever its line height is.
        const padding = parseFloat(styles.paddingTop) + parseFloat(styles.paddingBottom);
        layer.style.lineHeight = `${input.clientHeight - (padding || 0)}px`;
    }
    layer.style.height = `${input.clientHeight}px`;

    const wrapperBox = wrapper.getBoundingClientRect();
    const inputBox = input.getBoundingClientRect();
    layer.style.left = `${inputBox.left - wrapperBox.left + input.clientLeft}px`;
    layer.style.top = `${inputBox.top - wrapperBox.top + input.clientTop}px`;
    layer.scrollLeft = input.scrollLeft;
    layer.scrollTop = input.scrollTop;
};

/** How far a line `width` wide scrolls to show `mark`: not at all when the mark already fits. */
export const firstMarkScroll = (
    mark: Pick<HTMLElement, "offsetLeft" | "offsetWidth">,
    width: number
): number => {
    if (mark.offsetLeft + mark.offsetWidth <= width) {
        return 0;
    }
    return Math.max(0, mark.offsetLeft - MARK_MARGIN);
};
