// An empty value falls through to the next level.
export class EffectiveBaseUrl {
    static readonly KEY = "baseUrl";

    private constructor(private readonly url: string | null) {}

    // `values` are most specific first.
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
