import { PublicUrl } from "@webiny/api-core/features/publicUrls/index.js";
import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";
import { ServiceDiscovery } from "@webiny/api-core/features/serviceDiscovery/index.js";

type App = "api" | "admin";

/**
 * AWS: the `api` and `admin` Pulumi apps write their public URL (custom domain if set, CloudFront
 * otherwise) into the service manifest at deploy time. The API is deployed before the Admin app, so
 * the Admin URL is unknown until the Admin app has been deployed.
 *
 * `ServiceDiscovery` caches the manifest for the life of the Lambda container. A container that read
 * it before the Admin app was deployed (the first deploy's installer warms the API) would otherwise
 * never learn the Admin URL. So when a URL is missing, the manifest is read again, at most once per
 * `RELOAD_INTERVAL_MS` per container, so a deployment without an Admin app doesn't query on every call.
 */
class ManifestPublicUrlsImpl implements PublicUrls.Interface {
    static readonly RELOAD_INTERVAL_MS = 30_000;
    private static nextReloadAt = 0;

    async getApiUrl() {
        return this.getUrl("api");
    }

    async getAdminUrl() {
        return this.getUrl("admin");
    }

    private async getUrl(app: App) {
        const url = await this.readUrl(app);
        if (url.isKnown() || Date.now() < ManifestPublicUrlsImpl.nextReloadAt) {
            return url;
        }

        ManifestPublicUrlsImpl.nextReloadAt =
            Date.now() + ManifestPublicUrlsImpl.RELOAD_INTERVAL_MS;
        ServiceDiscovery.clear();

        return this.readUrl(app);
    }

    private async readUrl(app: App) {
        const manifest = await ServiceDiscovery.load();
        return PublicUrl.from(manifest?.[app]?.url);
    }
}

export const ManifestPublicUrls = PublicUrls.createImplementation({
    implementation: ManifestPublicUrlsImpl,
    dependencies: []
});
