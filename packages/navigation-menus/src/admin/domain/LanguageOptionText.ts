/**
 * How a language reads in a list or a picker: "<name> (<code>)". A language without a name reads
 * as its code. Sentences use the bare name instead.
 */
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
