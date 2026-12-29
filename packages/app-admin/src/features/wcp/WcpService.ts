import { makeAutoObservable, runInAction } from "mobx";
import { createImplementation } from "@webiny/di";
import { LocalStorage } from "@webiny/app/features/localStorage";
import { EnvConfig } from "@webiny/app/features/envConfig";
import { ProjectStatus } from "@webiny/wcp";
import { WcpEnvironment } from "@webiny/wcp";
import type { ProjectStatusDto } from "@webiny/wcp";
import type { WcpEnvironmentDto } from "@webiny/wcp";
import { WcpService as Abstraction, WcpGateway } from "./abstractions.js";

const STATUS_STORAGE_KEY = "wcp/status";
const ENVIRONMENT_STORAGE_KEY = "wcp/environment";

class WcpServiceImpl implements Abstraction.Interface {
    private status: ProjectStatus = ProjectStatus.fromFeature(undefined);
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
        // Without a WCP project there is nothing to load.
        if (!this.envConfig.get("wcpProjectId")) {
            return;
        }

        // The cached values are used until the project is revalidated in the background.
        try {
            const cachedStatus = this.localStorage.get<ProjectStatusDto>(STATUS_STORAGE_KEY);
            this.status = ProjectStatus.fromDto(cachedStatus) ?? this.status;
            const cachedEnvironment =
                this.localStorage.get<WcpEnvironmentDto>(ENVIRONMENT_STORAGE_KEY);
            this.environment = WcpEnvironment.fromDto(cachedEnvironment);
        } catch (error) {
            console.warn("Failed to load WCP project from localStorage:", error);
        }

        /* Load/Revalidate WCP project in the background. */
        this.loadProject();
    }

    getStatus(): ProjectStatus {
        return this.status;
    }

    getEnvironment(): WcpEnvironment | null {
        return this.environment;
    }

    async loadProject(): Promise<void> {
        // If WCP is not configured, nothing to load
        if (!this.envConfig.get("wcpProjectId")) {
            return;
        }

        try {
            const project = await this.gateway.fetchProject();

            if (!project) {
                throw new Error("No WCP project data received.");
            }

            const { status, environment } = project;

            runInAction(() => {
                this.status = status;
                this.environment = environment;
            });

            // Cache in localStorage
            this.localStorage.set(STATUS_STORAGE_KEY, status.toDto());
            this.localStorage.set(ENVIRONMENT_STORAGE_KEY, environment?.toDto() ?? null);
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
