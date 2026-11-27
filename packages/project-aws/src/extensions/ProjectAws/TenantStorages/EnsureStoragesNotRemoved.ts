import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { GracefulError } from "@webiny/project";
import {
    getTenantStoragesFromExtension,
    TENANT_STORAGE_AURORA_POSTGRES
} from "~/pulumi/apps/extensions/getTenantStoragesFromExtension.js";

/** A storage as the core stack output records it (`storages`, see `AddTenantStorages`). */
export interface DeployedTenantStorage {
    id: string;
    retired?: boolean;
}

/**
 * Tenants keep their storage's id in their `settings.storage`, so a storage that disappears from
 * the config would leave them on a database the API no longer knows, and Pulumi would delete it.
 * Compares the storages the core was deployed with (its `storages` stack output) with the ones the
 * config declares, and stops the deploy, before Pulumi runs, when one that was deployed is missing
 * and wasn't retired when it was deployed. A first deploy, or a core deployed before storages
 * existed, has nothing to compare.
 *
 * Retiring first is the operator's promise that no tenant runs on the storage any more: there is no
 * check of the tenants at deploy time.
 *
 * Rendered by `ProjectAws`, not by `<Infra.TenantStorage.AuroraPostgres>`, so it still runs when the
 * declaration is deleted.
 */
export class EnsureStoragesNotRemovedImpl implements CoreBeforeDeploy.Interface {
    constructor(
        private coreStackOutputService: CoreStackOutputService.Interface,
        private getProjectConfigService: GetProjectConfigService.Interface
    ) {}

    async execute() {
        const output = await this.coreStackOutputService.execute();
        const deployed = output?.storages as DeployedTenantStorage[] | undefined;
        if (!Array.isArray(deployed) || !deployed.length) {
            return;
        }

        const projectConfig = await this.getProjectConfigService.execute();
        const declared = new Set(getTenantStoragesFromExtension(projectConfig).map(s => s.id));

        const removed = deployed.filter(storage => {
            return !declared.has(storage.id) && storage.retired !== true;
        });
        if (!removed.length) {
            return;
        }

        const ids = removed.map(storage => `\`${storage.id}\``).join(", ");
        throw GracefulError.from(
            new Error(
                removed.length === 1
                    ? `Storage ${ids} was removed but not retired.`
                    : `Storages ${ids} were removed but not retired.`
            ),
            [
                "Tenants may still run on it: each one keeps its storage's id in its settings.",
                "",
                "Your options:",
                "• To keep it, put its %s back in your %s config file.",
                "• To remove it, first move its tenants to another storage, mark it %s and deploy, then remove it and deploy again.",
                "  A retired storage is offered to no new tenant, and its database stays until you remove it."
            ].join("\n"),
            TENANT_STORAGE_AURORA_POSTGRES,
            "webiny.config.tsx",
            "retired"
        );
    }
}

export const EnsureStoragesNotRemoved = CoreBeforeDeploy.createImplementation({
    implementation: EnsureStoragesNotRemovedImpl,
    dependencies: [CoreStackOutputService, GetProjectConfigService]
});
