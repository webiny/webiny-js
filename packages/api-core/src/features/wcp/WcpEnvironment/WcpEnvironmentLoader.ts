import type { KernelInstance } from "@webiny/api-kernel-core";
import { fetchWcpEnvironment } from "@webiny/wcp";
import { WcpEnvironment } from "@webiny/wcp";
import type { WcpProjectEnvironment } from "@webiny/wcp/types.js";
import type { Logger } from "~/features/logger/abstractions.js";
import { ProcessCache } from "~/features/processCache/index.js";
import type { LoadedValue } from "~/features/processCache/index.js";
import { WcpLicenseLoader } from "~/features/wcp/WcpLicenseLoader.js";

// The admin waits on this lookup at boot, so WCP gets less time than the CLI gives it.
const TIMEOUT_MS = 3_000;

// Static like `WcpLicenseLoader`: one environment per process, and request containers don't outlive a request.
export class WcpEnvironmentLoader {
    private static readonly cache = new ProcessCache<WcpEnvironment | null>(1);

    static async load(
        logger: Logger.Interface,
        kernel?: KernelInstance.Interface
    ): Promise<WcpEnvironment | null> {
        const projectEnvironment = WcpLicenseLoader.getProjectEnvironment();
        if (!projectEnvironment) {
            return null;
        }

        const known = WcpEnvironment.fromId(projectEnvironment.id);
        if (known) {
            return known;
        }

        return WcpEnvironmentLoader.cache.load({
            key: "environment",
            owner: kernel,
            load: () => WcpEnvironmentLoader.fetch(projectEnvironment, logger)
        });
    }

    static reset(): void {
        WcpEnvironmentLoader.cache.clear();
    }

    private static async fetch(
        projectEnvironment: WcpProjectEnvironment,
        logger: Logger.Interface
    ): Promise<LoadedValue<WcpEnvironment | null>> {
        try {
            const environment = await fetchWcpEnvironment({
                apiKey: projectEnvironment.apiKey,
                orgId: projectEnvironment.org.id,
                projectId: projectEnvironment.project.id,
                timeoutMs: TIMEOUT_MS
            });
            const found = WcpEnvironment.fromId(environment.id);
            return {
                value: found,
                expiresAt: found ? Number.POSITIVE_INFINITY : 0,
                failed: !found
            };
        } catch (error) {
            // A failed lookup isn't kept, so the next call asks WCP again.
            logger.warn({ error }, "Could not get the WCP environment of the project.");
            return { value: null, expiresAt: 0, failed: true };
        }
    }
}
