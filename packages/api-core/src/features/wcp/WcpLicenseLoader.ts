import type { KernelInstance } from "@webiny/api-kernel-core";
import { getWcpProjectLicense, NullLicense, License } from "@webiny/wcp";
import type { DecryptedWcpProjectLicense } from "@webiny/wcp/types.js";
import type { ILicense } from "@webiny/wcp/types.js";
import type { WcpProjectEnvironment } from "@webiny/wcp/types.js";
import { ProcessCache } from "~/features/processCache/index.js";
import { resolveWcpProjectEnvironment } from "~/features/wcp/resolveWcpProjectEnvironment.js";

const LICENSE_KEY = "license";
const BLOCK_MS = 5 * 60 * 1000;

/*
 * A license is kept until the current 5-minute block of the clock is over, not for 5 minutes, so
 * all server instances of a deployment fetch it again at the same time.
 */
const getBlockEnd = (): number => {
    return (Math.floor(Date.now() / BLOCK_MS) + 1) * BLOCK_MS;
};

/**
 * Loads and process-caches the WCP project license. Static because the cache is process-global (one
 * license per deployment): the pre-register refresh in `registerApiRequestStack` calls `load()` to
 * populate it, and `WcpLicenseProvider` / register-time feature-flag gates read it synchronously via
 * `getCached()`. Not DI — it must be usable before any container exists (before register).
 */
export class WcpLicenseLoader {
    private static readonly wcpProjectEnvironment = resolveWcpProjectEnvironment();

    // The license of the current 5-minute block.
    private static readonly fresh = new ProcessCache<ILicense>(1);

    // The last license known, also once its block is over.
    private static license: ILicense = new NullLicense();

    static getProjectEnvironment(): WcpProjectEnvironment | null {
        return WcpLicenseLoader.wcpProjectEnvironment;
    }

    /**
     * Synchronously read the currently cached license. `load()` must have been awaited at least once
     * this request (the pre-register refresh does this), so this reflects the live license — letting
     * register()-time feature-flag checks read it synchronously.
     */
    static getCached(): ILicense {
        return WcpLicenseLoader.license;
    }

    /**
     * Seed the cache with an already-resolved license (tests pass a pre-built one). Marks it fresh so
     * a subsequent `load()` returns it without a fetch. This is how `WcpLicenseProviderImpl` installs
     * an initial license.
     */
    static seed(license: ILicense): void {
        WcpLicenseLoader.license = license;
        WcpLicenseLoader.fresh.set(LICENSE_KEY, { value: license, expiresAt: getBlockEnd() });
    }

    static async load(
        testProjectLicense?: DecryptedWcpProjectLicense,
        kernel?: KernelInstance.Interface
    ): Promise<ILicense> {
        if (testProjectLicense) {
            WcpLicenseLoader.license = License.fromLicenseDto(testProjectLicense);
            return WcpLicenseLoader.license;
        }

        const env = WcpLicenseLoader.wcpProjectEnvironment;
        if (!env) {
            return WcpLicenseLoader.license;
        }

        // Requests that arrive together wait for one fetch. One that throws is tried again next time.
        // Kernels fetch on their own, so what this returns can be the better license another one got.
        WcpLicenseLoader.license = await WcpLicenseLoader.fresh.load({
            key: LICENSE_KEY,
            owner: kernel,
            load: async () => {
                const expiresAt = getBlockEnd();
                const decryptedLicenseDto = await getWcpProjectLicense({
                    orgId: env.org.id,
                    projectId: env.project.id,
                    projectEnvironmentApiKey: env.apiKey
                });
                return {
                    value: License.fromLicenseDto(decryptedLicenseDto),
                    expiresAt,
                    // A request that failed also gets `null`.
                    failed: !decryptedLicenseDto
                };
            }
        });
        return WcpLicenseLoader.license;
    }
}
