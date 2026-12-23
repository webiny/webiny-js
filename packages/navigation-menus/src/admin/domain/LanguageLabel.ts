import type { LanguageDto } from "@webiny/languages/admin/features/listLanguages/abstractions.js";

// A menu's language as shown: its name when known, else its code.
export class LanguageLabel {
    static readonly ANY = "Any language";

    private constructor(private readonly label: string) {}

    static from(language: string | null, languages: LanguageDto[] | null): LanguageLabel {
        if (!language) {
            return new LanguageLabel(LanguageLabel.ANY);
        }
        const known = languages?.find(item => item.code === language);
        return new LanguageLabel(known?.name ?? language);
    }

    toString(): string {
        return this.label;
    }
}
