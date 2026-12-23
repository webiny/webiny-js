import type { WbPageOption } from "./WbPageOption.js";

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
