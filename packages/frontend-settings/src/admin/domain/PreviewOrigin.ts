/**
 * The origin a preview is loaded from. Reachability is checked against the origin, not the full
 * preview URL: whether a frontend is listening doesn't depend on the page.
 */
export class PreviewOrigin {
    private constructor(private readonly origin: string) {}

    // A URL that can't be parsed has no origin to check, so it gives an empty one.
    static fromUrl(url: string): PreviewOrigin {
        if (!URL.canParse(url)) {
            return new PreviewOrigin("");
        }
        const parsed = new URL(url);
        return new PreviewOrigin(parsed.origin);
    }

    static empty(): PreviewOrigin {
        return new PreviewOrigin("");
    }

    isEmpty(): boolean {
        return this.origin === "";
    }

    equals(other: PreviewOrigin): boolean {
        return this.origin === other.origin;
    }

    toString(): string {
        return this.origin;
    }
}
