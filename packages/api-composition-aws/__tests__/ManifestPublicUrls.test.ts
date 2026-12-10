import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { afterEach } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/feature/api";
import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";
import { PublicUrlsFeature } from "@webiny/api-core/features/publicUrls/index.js";
import { ServiceDiscovery } from "@webiny/api-core/features/serviceDiscovery/index.js";
import { ManifestPublicUrlsFeature } from "~/publicUrls/feature.js";

const withManifests = (
    manifests: Array<{ name: string; manifest: Record<string, any> }> | undefined
) => {
    ServiceDiscovery.clear();
    ServiceDiscovery.setLoader({ load: async () => manifests });
};

const API = { name: "api", manifest: { url: "https://api.example.com" } };
const ADMIN = { name: "admin", manifest: { url: "https://admin.example.com" } };

/** The reload interval is per container (static), so every case starts well past the last one's. */
let now = Date.parse("2026-01-01T00:00:00Z");

describe("ManifestPublicUrls", () => {
    let container: Container;

    beforeEach(() => {
        now += 60 * 60 * 1000;
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(now);

        container = new Container();
        PublicUrlsFeature.register(container);
        ManifestPublicUrlsFeature.register(container);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("reads the API and Admin URLs from the service manifest", async () => {
        withManifests([
            { name: "api", manifest: { url: "https://api.example.com/" } },
            { name: "admin", manifest: { url: "https://admin.example.com" } }
        ]);

        const publicUrls = container.resolve(PublicUrls);

        expect((await publicUrls.getApiUrl()).toString()).toBe("https://api.example.com");
        expect((await publicUrls.getAdminUrl()).toString()).toBe("https://admin.example.com");
    });

    it("returns an unknown Admin URL before the Admin app is deployed", async () => {
        withManifests([{ name: "api", manifest: { url: "https://api.example.com" } }]);

        const publicUrls = container.resolve(PublicUrls);

        expect((await publicUrls.getApiUrl()).toString()).toBe("https://api.example.com");
        expect((await publicUrls.getAdminUrl()).isKnown()).toBe(false);
    });

    it("returns unknown URLs when there are no manifests", async () => {
        withManifests(undefined);

        const publicUrls = container.resolve(PublicUrls);

        expect((await publicUrls.getApiUrl()).isKnown()).toBe(false);
        expect((await publicUrls.getAdminUrl()).isKnown()).toBe(false);
    });

    it("reads the manifest again when the Admin URL was missing from the cached one", async () => {
        const loaded: Array<typeof API>[] = [[API], [API, ADMIN]];
        const load = vi.fn(async () => loaded.shift());
        ServiceDiscovery.clear();
        ServiceDiscovery.setLoader({ load });

        const publicUrls = container.resolve(PublicUrls);

        // The first read caches a manifest from before the Admin app was deployed.
        expect((await publicUrls.getApiUrl()).toString()).toBe("https://api.example.com");
        expect(load).toHaveBeenCalledTimes(1);

        // The Admin URL is missing from it, so the manifest is read again and the URL is found.
        expect((await publicUrls.getAdminUrl()).toString()).toBe("https://admin.example.com");
        expect(load).toHaveBeenCalledTimes(2);

        // Known URLs come from the cache.
        expect((await publicUrls.getAdminUrl()).toString()).toBe("https://admin.example.com");
        expect(load).toHaveBeenCalledTimes(2);
    });

    it("reads the manifest again at most once per interval while the Admin URL stays missing", async () => {
        const load = vi.fn(async () => [API]);
        ServiceDiscovery.clear();
        ServiceDiscovery.setLoader({ load });

        const publicUrls = container.resolve(PublicUrls);

        expect((await publicUrls.getAdminUrl()).isKnown()).toBe(false);
        expect(load).toHaveBeenCalledTimes(2);

        vi.setSystemTime(now + 29_000);
        expect((await publicUrls.getAdminUrl()).isKnown()).toBe(false);
        expect(load).toHaveBeenCalledTimes(2);

        vi.setSystemTime(now + 31_000);
        expect((await publicUrls.getAdminUrl()).isKnown()).toBe(false);
        expect(load).toHaveBeenCalledTimes(3);
    });
});
