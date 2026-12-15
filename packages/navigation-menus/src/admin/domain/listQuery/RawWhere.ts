export interface RawWhereParsed {
    ok: true;
    where: Record<string, unknown> | undefined;
}

export interface RawWhereInvalid {
    ok: false;
    error: string;
}

export type RawWhereResult = RawWhereParsed | RawWhereInvalid;

/** The raw filter text of a list query. */
export class RawWhere {
    private static readonly INVALID_JSON_TEXT = "This is not valid JSON.";
    private static readonly NOT_OBJECT_TEXT = "Use a JSON object.";

    /** The raw filter text of a stored `where`: pretty JSON, empty for no filter. */
    static text(where: unknown): string {
        if (where === undefined || where === null) {
            return "";
        }
        return JSON.stringify(where, null, 2);
    }

    /** Parses the raw filter text; an empty text clears `where`. */
    static parse(text: string): RawWhereResult {
        if (text.trim() === "") {
            return { ok: true, where: undefined };
        }
        let value: unknown;
        try {
            value = JSON.parse(text);
        } catch {
            return { ok: false, error: RawWhere.INVALID_JSON_TEXT };
        }
        if (typeof value !== "object" || value === null || Array.isArray(value)) {
            return { ok: false, error: RawWhere.NOT_OBJECT_TEXT };
        }
        const where: Record<string, unknown> = { ...value };
        return { ok: true, where };
    }
}
