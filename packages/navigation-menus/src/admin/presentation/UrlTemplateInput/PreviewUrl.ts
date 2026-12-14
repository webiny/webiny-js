import { buildMenuUrl } from "~/shared/menuUrl.js";
import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";

/** The preview of a URL template, built by the same rule as the API's menu URLs. */
export class PreviewUrl {
    private constructor(private readonly value: string) {}

    static from(
        baseUrl: string | null,
        path: string,
        trailingSlash: TrailingSlashMode | null
    ): PreviewUrl {
        const url = buildMenuUrl(path, {
            baseUrl: baseUrl ?? undefined,
            trailingSlash: trailingSlash ?? undefined
        });
        return new PreviewUrl(url ?? path);
    }

    text(): string {
        return this.value;
    }
}
