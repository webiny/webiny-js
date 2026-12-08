import { createImplementation } from "@webiny/di";
import { GetApp } from "@webiny/project/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { Serve } from "@webiny/project/abstractions/index.js";
import { UiService } from "@webiny/project/abstractions/index.js";
import { ServersWatcher } from "@webiny/project/features/Watch/watchers/ServersWatcher.js";
import { type IServerProcessSpec } from "@webiny/project/features/Watch/watchers/ServersWatcher.js";
import { spawnApiServer } from "./spawnApiServer.js";
import { spawnAdminServer } from "./spawnAdminServer.js";
import { spawnDevProxy } from "./spawnDevProxy.js";
import { isDevProxyEnabled } from "./devProxy/index.js";
import { createDatabaseProcesses } from "./databaseProcesses.js";
import { getStandaloneDatabase } from "../deploy/getStandaloneDbDriver.js";
import { formatStandaloneStoragesLine } from "../deploy/tenantStoragesEnv.js";

/**
 * Standalone hosting-type Serve implementation: describes the server process(es) for the requested app(s) as
 * a `ServersWatcher` (lazy — nothing spawns until the caller runs them) and returns it. Replaces the
 * base DefaultServe (which refuses). api = HTTP handler; admin = static SPA; no app = both. Build
 * checks run via a decorator (serveWithBuildChecks); terminal rendering + lifecycle are the caller's
 * job.
 */
export class StandaloneServe implements Serve.Interface {
    constructor(
        private getApp: GetApp.Interface,
        private ui: UiService.Interface,
        private getProjectConfigService: GetProjectConfigService.Interface
    ) {}

    async execute(params: Serve.Params): Promise<Serve.Result> {
        const serveApi = !params.app || params.app === "api";
        const serveAdmin = !params.app || params.app === "admin";

        if (!serveApi && !serveAdmin) {
            this.ui.warning(
                `Unknown app %s. Run one of: %s, %s, or %s.`,
                `"${params.app}"`,
                "webiny-standalone serve",
                "webiny-standalone serve api",
                "webiny-standalone serve admin"
            );
            return { serversWatcher: new ServersWatcher([]) };
        }

        // Serving both in one process: ignore a generic injected PORT so api and admin don't both
        // grab it — each falls back to its own dedicated port.
        const both = serveApi && serveAdmin;
        const specs: IServerProcessSpec[] = [];

        if (serveApi) {
            /*
             * `<Infra.Pglite>` and each `<Infra.TenantStorage.Pglite>`: start the databases first;
             * the api waits until they are all ready, then starts with the extra storages in its
             * environment.
             */
            const database = await getStandaloneDatabase(this.getProjectConfigService);
            this.ui.info("%s", formatStandaloneStoragesLine(database));
            const databases = createDatabaseProcesses(database);
            specs.push(...databases.specs);

            const app = this.getApp.execute("api");
            specs.push({
                name: "api",
                spawn: async () => {
                    await databases.ready;
                    return spawnApiServer(app, { watch: false, ignoreGenericPort: both });
                }
            });
        }

        if (serveAdmin) {
            const app = this.getApp.execute("admin");
            specs.push({
                name: "admin",
                spawn: () => spawnAdminServer(app, { ignoreGenericPort: both })
            });
        }

        // The single-port proxy in front of the two, when the CLI asked for one. Last, so it's the
        // last line of the startup output and the URL worth opening is the one left on screen.
        if (isDevProxyEnabled()) {
            specs.push({ name: "proxy", spawn: () => spawnDevProxy() });
        }

        return { serversWatcher: new ServersWatcher(specs) };
    }
}

export const standaloneServe = createImplementation({
    abstraction: Serve,
    implementation: StandaloneServe,
    dependencies: [GetApp, UiService, GetProjectConfigService]
});
