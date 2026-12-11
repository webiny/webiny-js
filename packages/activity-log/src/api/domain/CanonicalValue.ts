/**
 * A value serialised so that two values meaning the same thing give the same string, in any key
 * order, on any runtime.
 *
 * The CMS spells some values more than one way depending on how a write arrived, so four
 * normalisations apply:
 *
 *   - `undefined`, `null`, `""`, `[]` and an object holding nothing are one value. A cleared text
 *     field is `""` from the admin form, `null` from a GraphQL write, and missing after a shallow
 *     merge; a field added to the model later is missing on older revisions and `[]` or `{}` once
 *     saved with its default. None of those is a change.
 *   - Object keys are sorted, and keys holding an absent value are dropped, so `{ a: "" }` equals
 *     `{}`, which equals no value at all.
 *   - Numbers have one spelling: `1` and `1.0` agree, `-0` is `0`, and non-finite numbers, which
 *     cannot survive storage, are absent.
 *   - Every value is tagged with its type, so the string `"1"` never equals the number `1`.
 */
export class CanonicalValue {
    private static readonly ABSENT = "~";

    private constructor(private readonly form: string) {}

    static of(value: unknown): CanonicalValue {
        const form = CanonicalValue.serialise(value);
        return new CanonicalValue(form);
    }

    isAbsent(): boolean {
        return this.form === CanonicalValue.ABSENT;
    }

    equals(other: CanonicalValue): boolean {
        return this.form === other.form;
    }

    toString(): string {
        return this.form;
    }

    private static serialise(value: unknown): string {
        if (value === undefined || value === null || value === "") {
            return CanonicalValue.ABSENT;
        }

        if (typeof value === "boolean") {
            return value ? "b1" : "b0";
        }

        if (typeof value === "number") {
            return CanonicalValue.serialiseNumber(value);
        }

        if (typeof value === "bigint") {
            return `n${value}`;
        }

        if (typeof value === "string") {
            return `s${JSON.stringify(value)}`;
        }

        if (value instanceof Date) {
            const time = value.getTime();
            return Number.isNaN(time) ? CanonicalValue.ABSENT : `d${value.toISOString()}`;
        }

        if (Array.isArray(value)) {
            if (value.length === 0) {
                return CanonicalValue.ABSENT;
            }
            // Order matters in a list, and absent items stay: dropping one would shift every index.
            const items = value.map(item => CanonicalValue.serialise(item));
            return `a[${items.join(",")}]`;
        }

        if (typeof value === "object") {
            const object = value as Record<string, unknown>;
            return CanonicalValue.serialiseObject(object);
        }

        // Functions and symbols cannot appear in entry values.
        return CanonicalValue.ABSENT;
    }

    private static serialiseObject(value: Record<string, unknown>): string {
        const entries: string[] = [];
        const keys = Object.keys(value).sort();

        for (const key of keys) {
            const form = CanonicalValue.serialise(value[key]);
            if (form === CanonicalValue.ABSENT) {
                continue;
            }
            entries.push(`${JSON.stringify(key)}:${form}`);
        }

        if (entries.length === 0) {
            return CanonicalValue.ABSENT;
        }

        return `o{${entries.join(",")}}`;
    }

    private static serialiseNumber(value: number): string {
        if (!Number.isFinite(value)) {
            return CanonicalValue.ABSENT;
        }
        // `value === 0` is also true for -0, which this turns into 0.
        if (value === 0) {
            return "n0";
        }
        return `n${value}`;
    }
}
