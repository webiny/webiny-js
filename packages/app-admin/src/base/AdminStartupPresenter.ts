import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import type { Container } from "@webiny/di";
import { DefaultRuntimeConfig } from "@webiny/app/features/runtimeConfig/index.js";
import { createRootContainer } from "./createRootContainer.js";
import { registerAdminFeatures } from "./registerAdminFeatures.js";
import type { CreateLegacyPlugins } from "./registerAdminFeatures.js";

type Status = "loading" | "ready" | "failed";

/**
 * Starts the admin: loads `config.json`, then builds the root container from it.
 *
 * The container can't exist before the file is loaded, because `EnvConfig` and the API URL are
 * built from it. So this runs first, outside DI, and is the only code that sees the raw values
 * before they are registered as `RuntimeConfig`.
 */
export class AdminStartupPresenter {
    private status: Status = "loading";
    private error: string | undefined = undefined;
    private container: Container | undefined = undefined;

    constructor(private createLegacyPlugins: CreateLegacyPlugins | undefined) {
        makeAutoObservable(this, {}, { autoBind: true });
    }

    get vm() {
        return {
            status: this.status,
            error: this.error,
            container: this.container
        };
    }

    async start(): Promise<void> {
        runInAction(() => {
            this.status = "loading";
            this.error = undefined;
        });

        let runtimeConfig: DefaultRuntimeConfig;
        try {
            runtimeConfig = await DefaultRuntimeConfig.load();
        } catch (error) {
            console.error("The Admin app could not load its configuration.", error);
            runInAction(() => {
                this.status = "failed";
                this.error = error instanceof Error ? error.message : String(error);
            });
            return;
        }

        const container = createRootContainer(runtimeConfig);
        registerAdminFeatures(container, this.createLegacyPlugins);

        runInAction(() => {
            this.container = container;
            this.status = "ready";
        });
    }
}
