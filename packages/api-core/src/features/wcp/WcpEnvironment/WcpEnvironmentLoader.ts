import { fetchWcpEnvironment } from "@webiny/wcp";
import { WcpEnvironment } from "@webiny/wcp";
import type { WcpProjectEnvironment } from "@webiny/wcp/types.js";
import type { Logger } from "~/features/logger/abstractions.js";
import { WcpLicenseLoader } from "~/features/wcp/WcpLicenseLoader.js";

// The admin waits on this lookup at boot, so WCP gets less time than the CLI gives it.
const TIMEOUT_MS = 3_000;

// Static like `WcpLicenseLoader`: one environment per process, and request containers don't outlive a request.
export class WcpEnvironmentLoader {
    private static found: WcpEnvironment | null = null;
    private static inflight: Promise<WcpEnvironment | null> | null = null;

    static async load(logger: Logger.Interface): Promise<WcpEnvironment | null> {
        if (WcpEnvironmentLoader.found) {
            return WcpEnvironmentLoader.found;
        }

        const projectEnvironment = WcpLicenseLoader.getProjectEnvironment();
        if (!projectEnvironment) {
            return null;
        }

        const known = WcpEnvironment.fromId(projectEnvironment.id);
        if (known) {
            WcpEnvironmentLoader.found = known;
            return known;
        }

        if (!WcpEnvironmentLoader.inflight) {
            const request = WcpEnvironmentLoader.fetch(projectEnvironment, logger);
            WcpEnvironmentLoader.inflight = request.finally(() => {
                WcpEnvironmentLoader.inflight = null;
            });
        }
        return WcpEnvironmentLoader.inflight;
    }

    static reset(): void {
        WcpEnvironmentLoader.found = null;
        WcpEnvironmentLoader.inflight = null;
    }

    private static async fetch(
        projectEnvironment: WcpProjectEnvironment,
        logger: Logger.Interface
    ): Promise<WcpEnvironment | null> {
        try {
            const environment = await fetchWcpEnvironment({
                apiKey: projectEnvironment.apiKey,
                orgId: projectEnvironment.org.id,
                projectId: projectEnvironment.project.id,
                timeoutMs: TIMEOUT_MS
            });
            WcpEnvironmentLoader.found = WcpEnvironment.fromId(environment.id);
            return WcpEnvironmentLoader.found;
        } catch (error) {
            // A failed lookup isn't kept, so the next call asks WCP again.
            logger.warn({ error }, "Could not get the WCP environment of the project.");
            return null;
        }
    }
}
