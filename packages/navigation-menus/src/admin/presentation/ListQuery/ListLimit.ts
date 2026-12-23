export interface ListLimitErrorInput {
    limit: unknown;
    maxLimit: number;
    initLimit: unknown;
    errors: Record<string, string>;
}

export class ListLimit {
    private static readonly DEFAULT_LIMIT = 10;
    private static readonly INTEGER_TEXT = /^-?\d+$/;

    public static toText(limit: unknown): string {
        return typeof limit === "number" ? String(limit) : "";
    }

    // `undefined` removes the key, so the server default applies.
    public static parse(text: string): number | undefined {
        const trimmed = text.trim();
        if (!ListLimit.INTEGER_TEXT.test(trimmed)) {
            return undefined;
        }
        const limit = Number(trimmed);
        return limit >= 1 ? limit : undefined;
    }

    // Keeps the typed text while it still means the stored limit, so "0" or "" stays as typed.
    public static followText(text: string, limit: unknown): string {
        return ListLimit.parse(text) === limit ? text : ListLimit.toText(limit);
    }

    public static note(maxLimit: number): string {
        if (maxLimit <= 0) {
            return `Default ${ListLimit.DEFAULT_LIMIT}`;
        }
        return `Default ${ListLimit.DEFAULT_LIMIT}, up to ${maxLimit}`;
    }

    public static errorText(maxLimit: number, changedMaximum: boolean): string {
        if (changedMaximum) {
            return `Use ${maxLimit} or less. The maximum changed after this rule was saved.`;
        }
        return `Use ${maxLimit} or less.`;
    }

    public static error(input: ListLimitErrorInput): string | null {
        const { limit, maxLimit, initLimit, errors } = input;
        if (maxLimit > 0 && typeof limit === "number" && limit > maxLimit) {
            return ListLimit.errorText(maxLimit, limit === initLimit);
        }
        return errors.limit ?? null;
    }
}
