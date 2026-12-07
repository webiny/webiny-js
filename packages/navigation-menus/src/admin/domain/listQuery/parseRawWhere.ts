// Placeholders (Decision 8).
const INVALID_JSON_TEXT = "This is not valid JSON.";
const NOT_OBJECT_TEXT = "Use a JSON object.";

export interface RawWhereParsed {
    ok: true;
    where: Record<string, unknown> | undefined;
}

export interface RawWhereInvalid {
    ok: false;
    error: string;
}

export type RawWhereResult = RawWhereParsed | RawWhereInvalid;

/** Parses the raw filter text; an empty text clears `where`. */
export const parseRawWhere = (text: string): RawWhereResult => {
    if (text.trim() === "") {
        return { ok: true, where: undefined };
    }
    let value: unknown;
    try {
        value = JSON.parse(text);
    } catch {
        return { ok: false, error: INVALID_JSON_TEXT };
    }
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        return { ok: false, error: NOT_OBJECT_TEXT };
    }
    const where: Record<string, unknown> = { ...value };
    return { ok: true, where };
};
