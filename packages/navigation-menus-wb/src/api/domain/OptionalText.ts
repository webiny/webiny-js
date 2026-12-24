export class OptionalText {
    private constructor(readonly value: string | null) {}

    static from(text: string | null | undefined): OptionalText {
        const trimmed = text?.trim() ?? "";
        if (trimmed === "") {
            return new OptionalText(null);
        }
        return new OptionalText(trimmed);
    }
}
