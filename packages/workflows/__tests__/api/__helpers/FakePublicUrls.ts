import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";
import { PublicUrl } from "@webiny/api-core/features/publicUrls/index.js";

/*
 * The admin URL a test link is built on, without service discovery. `url: null` is "no URL",
 * `mode: "throw"` makes `getAdminUrl` throw (the link service must turn that into no link),
 * `calls` counts the lookups. Register with `container.registerInstance(PublicUrls, fake)`.
 */
export class FakePublicUrls implements PublicUrls.Interface {
    public url: string | null = "https://admin.example.com";
    public mode: "ok" | "throw" = "ok";
    public calls = 0;

    public async getApiUrl(): Promise<PublicUrl> {
        return PublicUrl.unknown();
    }

    public async getAdminUrl(): Promise<PublicUrl> {
        this.calls += 1;
        if (this.mode === "throw") {
            throw new Error("Service discovery is not available.");
        }
        return PublicUrl.from(this.url);
    }
}
