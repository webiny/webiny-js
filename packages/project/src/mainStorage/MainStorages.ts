import { GracefulError } from "~/GracefulError.js";
import type { IProjectConfigModel } from "~/abstractions/models/index.js";
import { MainStorage } from "~/extensions/MainStorage.js";

/**
 * The main storages a project config declares, on any hosting type, each named as the config
 * declares it. Tenant storages don't count, also the one marked with `default`: `DeclaredStorages` has both.
 *
 * The same component twice is two main storages. One that isn't rendered, e.g. inside an
 * `<Infra.Env.Is>` for another environment, isn't declared.
 */
export class MainStorages {
    private constructor(private readonly components: string[]) {}

    public static fromProjectConfig(projectConfig: IProjectConfigModel): MainStorages {
        const components = projectConfig
            .extensionsByType(MainStorage)
            .map(({ params }) => params.component);
        return new MainStorages(components);
    }

    /** A project runs on one main storage: refuses a config that declares a second one. */
    public assertOne(): void {
        if (this.components.length < 2) {
            return;
        }

        throw GracefulError.from(
            new Error("Your project config declares more than one main storage."),
            [
                "A project runs on one main storage, and your config declares %s.",
                "",
                "Keep one of them in your %s config file. If the project already has data, keep the one it runs on.",
                "To place tenants on another database, declare that database with %s instead."
            ].join("\n"),
            this.describe(),
            "webiny.config.tsx",
            "<Infra.Core.TenantStorage.*>"
        );
    }

    public isEmpty(): boolean {
        return this.components.length === 0;
    }

    /** Names each component once, and says which ones are repeated. */
    public describe(): string {
        return [...new Set(this.components)]
            .map(component => {
                const count = this.components.filter(other => other === component).length;
                return count > 1 ? `${component} more than once` : component;
            })
            .join(" and ");
    }
}
