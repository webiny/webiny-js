/**
 * The base URL a preview puts before a path: the most specific level's non-empty value, so an
 * empty value falls through to the next level; null when no level has one.
 */
export class EffectiveBaseUrl {
    private constructor(private readonly url: string | null) {}

    /** `values`: the levels' `baseUrl` values, most specific first. */
    static from(values: unknown[]): EffectiveBaseUrl {
        for (const value of values) {
            if (typeof value === "string" && value !== "") {
                return new EffectiveBaseUrl(value);
            }
        }
        return new EffectiveBaseUrl(null);
    }

    value(): string | null {
        return this.url;
    }
}
