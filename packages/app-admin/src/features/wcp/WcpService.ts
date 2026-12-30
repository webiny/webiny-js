import { makeAutoObservable, runInAction } from "mobx";
import { createImplementation } from "@webiny/di";
import { LocalStorage } from "@webiny/app/features/localStorage";
import { EnvConfig } from "@webiny/app/features/envConfig";
import { WcpEnvironment } from "@webiny/wcp";
import type { WcpEnvironmentDto } from "@webiny/wcp";
import type { ProjectStatusMessage } from "@webiny/wcp/types.js";
import { WcpService as Abstraction, WcpGateway } from "./abstractions.js";
import type { WcpProjectStatusDto } from "./types.js";

const STATUS_STORAGE_KEY = "wcp/status";
const ENVIRONMENT_STORAGE_KEY = "wcp/environment";
// Older versions of the admin cached the whole license under this key.
const LEGACY_LICENSE_STORAGE_KEY = "wcp/project";

class WcpServiceImpl implements Abstraction.Interface {
    private statusMessage: ProjectStatusMessage | null = null;
    private environment: WcpEnvironment | null = null;

    constructor(
        private gateway: WcpGateway.Interface,
        private localStorage: LocalStorage.Interface,
        private envConfig: EnvConfig.Interface
    ) {
        makeAutoObservable(this, {}, { autoBind: true });
        this.initializeFromLocalStorage();
    }

    private initializeFromLocalStorage(): void {
        this.localStorage.remove(LEGACY_LICENSE_STORAGE_KEY);

        if (!this.envConfig.get("wcpProjectId")) {
            return;
        }

        // The cached values are used until the project is revalidated in the background.
        try {
            const cachedStatus = this.localStorage.get<WcpProjectStatusDto>(STATUS_STORAGE_KEY);
            this.statusMessage = cachedStatus?.message ?? null;
            const cachedEnvironment =
                this.localStorage.get<WcpEnvironmentDto>(ENVIRONMENT_STORAGE_KEY);
            this.environment = WcpEnvironment.fromDto(cachedEnvironment);
        } catch (error) {
            console.warn("Failed to load WCP project from localStorage:", error);
        }

        /* Load/Revalidate WCP project in the background. */
        this.loadProject();
    }

    getStatusMessage(): ProjectStatusMessage | null {
        return this.statusMessage;
    }

    getEnvironment(): WcpEnvironment | null {
        return this.environment;
    }

    private async loadProject(): Promise<void> {
        try {
            const project = await this.gateway.fetchProject();

            if (!project) {
                throw new Error("No WCP project data received.");
            }

            runInAction(() => {
                this.statusMessage = project.status?.message ?? null;
                this.environment = WcpEnvironment.fromDto(project.environment);
            });

            // Cache in localStorage
            this.localStorage.set(STATUS_STORAGE_KEY, project.status);
            this.localStorage.set(ENVIRONMENT_STORAGE_KEY, project.environment);
        } catch (error) {
            console.error("Failed to load WCP project:", error);
        }
    }
}

export const WcpService = createImplementation({
    abstraction: Abstraction,
    implementation: WcpServiceImpl,
    dependencies: [WcpGateway, LocalStorage, EnvConfig]
});
