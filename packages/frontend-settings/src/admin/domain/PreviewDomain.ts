/**
 * A domain the preview loads pages and entries from. Trailing slashes don't make a different
 * domain, so `parse` drops them, and two domains compare equal regardless of how they were typed.
 */
export class PreviewDomain {
    private static readonly DEFAULT = "http://localhost:3000";

    private constructor(private readonly value: string) {}

    static parse(raw: string): PreviewDomain {
        return new PreviewDomain(raw.trim().replace(/\/+$/, ""));
    }

    // Where a frontend runs locally by default; used when the Frontend Domain setting is empty.
    static default(): PreviewDomain {
        return new PreviewDomain(PreviewDomain.DEFAULT);
    }

    // Equal when both are absent, or both are present and equal.
    static same(a: PreviewDomain | null, b: PreviewDomain | null): boolean {
        if (!a || !b) {
            return a === b;
        }
        return a.equals(b);
    }

    equals(other: PreviewDomain): boolean {
        return this.value === other.value;
    }

    toString(): string {
        return this.value;
    }
}
