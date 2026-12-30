/** How light a colour is, from 0 to 1, or `null` when it is see-through or not understood. */
export const lightness = (color: string): number | null => {
    const match = color.match(/^(rgba?|oklch|oklab)\(([^)]*)\)$/);
    if (!match) {
        return null;
    }
    const [channels, slashAlpha] = match[2].split("/");
    const parts = channels.split(/[\s,]+/).filter(Boolean);
    const alpha = parseFloat(slashAlpha ?? parts[3] ?? "1");
    if (alpha < 0.5) {
        return null;
    }
    if (match[1].startsWith("ok")) {
        const value = parseFloat(parts[0]);
        return parts[0].endsWith("%") ? value / 100 : value;
    }
    const [red, green, blue] = parts.map(parseFloat);
    return (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
};

/** True when the text of `element` is on a dark background, its own or one behind it. */
export const isOnDark = (element: HTMLElement): boolean => {
    for (let el: HTMLElement | null = element; el; el = el.parentElement) {
        const value = lightness(getComputedStyle(el).backgroundColor);
        if (value !== null) {
            return value < 0.5;
        }
    }
    return false;
};
