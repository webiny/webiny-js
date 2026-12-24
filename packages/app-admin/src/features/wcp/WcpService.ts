import { makeAutoObservable, runInAction } from "mobx";
import { createImplementation } from "@webiny/di";
import { LocalStorage } from "@webiny/app/features/localStorage";
import { EnvConfig } from "@webiny/app/features/envConfig";
import { License } from "@webiny/wcp";
import { NullLicense } from "@webiny/wcp";
import { WcpEnvironment } from "@webiny/wcp";
import type { WcpEnvironmentDto } from "@webiny/wcp";
import type { DecryptedWcpProjectLicense } from "@webiny/wcp/types.js";
import type { ILicense } from "@webiny/wcp/types.js";
import { WcpService as Abstraction, WcpGateway } from "./abstractions.js";
import { ReactLicense } from "./ReactLicense.js";
import type { WcpFeatureName } from "~/features/wcp/types.js";

const LOCAL_STORAGE_KEY = "wcp/project";
const ENVIRONMENT_STORAGE_KEY = "wcp/environment";

class WcpServiceImpl implements Abstraction.Interface {
    private project: ILicense = new ReactLicense(new NullLicense());
    private environment: WcpEnvironment | null = null;
    private loaded = false;

    constructor(
        private gateway: WcpGateway.Interface,
        private localStorage: LocalStorage.Interface,
        private envConfig: EnvConfig.Interface
    ) {
        makeAutoObservable(this, {}, { autoBind: true });
        this.initializeFromLocalStorage();
    }

    private initializeFromLocalStorage(): void {
        // If WCP is not configured, use NullLicense
        if (!this.envConfig.get("wcpProjectId")) {
            this.loaded = true;
            return;
        }

        // Try to load from localStorage
        try {
            const cachedData = this.localStorage.get<DecryptedWcpProjectLicense>(LOCAL_STORAGE_KEY);
            if (cachedData) {
                // If cache exists, we use that until the project is revalidated in the background.
                this.project = new ReactLicense(License.fromLicenseDto(cachedData));
                const cachedEnvironment =
                    this.localStorage.get<WcpEnvironmentDto>(ENVIRONMENT_STORAGE_KEY);
                this.environment = WcpEnvironment.fromDto(cachedEnvironment);
                this.loaded = true;
            }
        } catch (error) {
            console.warn("Failed to load WCP project from localStorage:", error);
        }

        /* Load/Revalidate WCP project in the background. */
        this.loadProject();
    }

    getProject(): ILicense {
        return this.project;
    }

    getEnvironment(): WcpEnvironment | null {
        return this.environment;
    }

    isLoaded(): boolean {
        return this.loaded;
    }

    canUseFeature(featureName: WcpFeatureName): boolean {
        if (!this.project) {
            return false;
        }
        return this.project.canUseFeature(featureName);
    }

    async loadProject(): Promise<void> {
        // If WCP is not configured, nothing to load
        if (!this.envConfig.get("wcpProjectId")) {
            return;
        }

        try {
            const data = await this.gateway.fetchProject();

            if (!data) {
                throw new Error("No WCP project data received.");
            }

            const license = new ReactLicense(License.fromLicenseDto(data.license));
            const environment = WcpEnvironment.fromDto(data.environment);

            runInAction(() => {
                this.project = license;
                this.environment = environment;
                this.loaded = true;
            });

            // Cache in localStorage
            this.localStorage.set(LOCAL_STORAGE_KEY, data.license);
            this.localStorage.set(ENVIRONMENT_STORAGE_KEY, data.environment);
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
