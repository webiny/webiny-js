import type { WbPageOption } from "./WbPageOption.js";

/** "<path> · <language name>", the language left out when the page has none. */
export class WbPageDescription {
    private constructor(private readonly text: string) {}

    static from(
        page: WbPageOption,
        languageLabel: (code: string | null) => string
    ): WbPageDescription {
        if (!page.language) {
            return new WbPageDescription(page.path);
        }
        return new WbPageDescription(`${page.path} · ${languageLabel(page.language)}`);
    }

    toString(): string {
        return this.text;
    }
}
