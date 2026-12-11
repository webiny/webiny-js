/** The preview of a URL template: the scope's base URL and the rendered path, one slash between. */
export class PreviewUrl {
    private constructor(private readonly value: string) {}

    static from(baseUrl: string | null, path: string): PreviewUrl {
        if (!baseUrl) {
            return new PreviewUrl(path);
        }
        const base = baseUrl.replace(/\/+$/, "");
        const rest = path.replace(/^\/+/, "");
        return new PreviewUrl(`${base}/${rest}`);
    }

    text(): string {
        return this.value;
    }
}
