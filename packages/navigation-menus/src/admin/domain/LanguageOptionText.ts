export class LanguageOptionText {
    private constructor(private readonly text: string) {}

    static from(code: string, name?: string | null): LanguageOptionText {
        if (!name || name === code) {
            return new LanguageOptionText(code);
        }
        return new LanguageOptionText(`${name} (${code})`);
    }

    toString(): string {
        return this.text;
    }
}
