import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";
import { HostingConfig } from "./abstractions.js";

/** The URLs come from `WEBINY_API_URL` / `WEBINY_ADMIN_URL`, read when the API starts. */
class HostingPublicUrlsImpl implements PublicUrls.Interface {
    constructor(private config: HostingConfig.Interface) {}

    async getApiUrl() {
        return this.config.apiUrl;
    }

    async getAdminUrl() {
        return this.config.adminUrl;
    }
}

export const HostingPublicUrls = PublicUrls.createImplementation({
    implementation: HostingPublicUrlsImpl,
    dependencies: [HostingConfig]
});
