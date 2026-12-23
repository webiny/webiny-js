import { getWcpEnvironmentId, WcpEnvironment } from "@webiny/wcp";
import type { WcpProjectEnvironment } from "@webiny/wcp/types.js";

type GetEnvironmentId = typeof getWcpEnvironmentId;

/*
 * Finds the WCP environment the project's API key belongs to. The CLI writes the environment ID
 * into `WCP_PROJECT_ENVIRONMENT`, so an AWS deploy or `webiny serve` already has it. A standalone
 * deploy started without the CLI only has the API key, so the ID is asked from WCP.
 *
 * An API key never moves to another environment, so a found environment is kept for the life of
 * the process. A failed lookup is not kept, and the next call asks again.
 */
export class WcpEnvironmentLoader {
    private found: WcpEnvironment | null = null;
    private inflight: Promise<WcpEnvironment | null> | null = null;

    constructor(
        private readonly projectEnvironment: WcpProjectEnvironment | null,
        private readonly getEnvironmentId: GetEnvironmentId = getWcpEnvironmentId
    ) {}

    async load(): Promise<WcpEnvironment | null> {
        if (this.found) {
            return this.found;
        }

        const env = this.projectEnvironment;
        if (!env) {
            return null;
        }

        const known = WcpEnvironment.fromId(env.id);
        if (known) {
            this.found = known;
            return known;
        }

        // Concurrent callers share one request to WCP.
        if (!this.inflight) {
            this.inflight = this.fetch(env).finally(() => {
                this.inflight = null;
            });
        }
        return this.inflight;
    }

    private async fetch(env: WcpProjectEnvironment): Promise<WcpEnvironment | null> {
        const id = await this.getEnvironmentId({
            orgId: env.org.id,
            projectId: env.project.id,
            projectEnvironmentApiKey: env.apiKey
        });
        this.found = WcpEnvironment.fromId(id);
        return this.found;
    }
}
