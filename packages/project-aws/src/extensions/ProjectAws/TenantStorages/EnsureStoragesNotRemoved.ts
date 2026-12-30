import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
import {
    GetProductionEnvironments,
    GetProjectConfigService,
    ProjectSdkParamsService,
    UiService
} from "@webiny/project/abstractions/index.js";
import { GracefulError } from "@webiny/project";
import { getDeclaredTenantStorages } from "~/pulumi/apps/extensions/getTenantStoragesFromExtension.js";
import { TenantStorage } from "~/pulumi/apps/extensions/TenantStorage.js";
import type { TenantStorageOutput } from "~/pulumi/apps/common/CoreOutput.js";

/* The components that declared the given storages, for the message on putting them back. */
const componentsOf = (storages: TenantStorage[]): string => {
    return [...new Set(storages.map(storage => storage.component))].join(" or ");
};

const idsOf = (storages: TenantStorage[]): string => {
    return storages.map(storage => `\`${storage.id}\``).join(", ");
};

/**
 * Tenants keep their storage's id in their `settings.storage`, so a storage that disappears from
 * the config would leave them on a database the API no longer knows, and Pulumi would delete an
 * Aurora storage's cluster. Covers every kind of extra storage: Aurora and external alike.
 * Compares the storages the core was deployed with (its `storages` stack output) with the ones the
 * config declares, and stops the deploy, before Pulumi runs, when one that was deployed and wasn't
 * retired when it was deployed is missing, or is now declared by another component: an
 * `<Infra.Core.TenantStorage.AuroraPostgres>` swapped for an external storage of the same id would
 * lose its cluster just as a removed one does. A first deploy, or a core deployed before storages
 * existed, has nothing to compare.
 *
 * Retiring first is the operator's promise that no tenant runs on the storage any more: there is no
 * check of the tenants at deploy time.
 *
 * In production, retiring doesn't lift the cluster's protections (Pulumi `protect`, Aurora
 * `deletionProtection`), so the deploy that removes a retired storage fails until the operator lifts
 * them by hand. The guard says so: in its removal steps, and as a warning when a retired storage is
 * removed in production.
 *
 * The storage marked with `default` never gets here: `EnsureDefaultStorageUnchanged` refuses to
 * remove or replace it, retired or not.
 *
 * Rendered by `ProjectAws`, not by a storage component, so it still runs when the declaration is
 * deleted.
 */
export class EnsureStoragesNotRemovedImpl implements CoreBeforeDeploy.Interface {
    constructor(
        private coreStackOutputService: CoreStackOutputService.Interface,
        private getProjectConfigService: GetProjectConfigService.Interface,
        private projectSdkParamsService: ProjectSdkParamsService.Interface,
        private getProductionEnvironments: GetProductionEnvironments.Interface,
        private ui: UiService.Interface
    ) {}

    async execute() {
        const output = await this.coreStackOutputService.execute();
        const outputs = output?.storages as TenantStorageOutput[] | undefined;
        if (!Array.isArray(outputs) || !outputs.length) {
            return;
        }
        const deployed = outputs.map(storage => TenantStorage.fromDeployed(storage));

        const projectConfig = await this.getProjectConfigService.execute();
        const declared = new Map(
            getDeclaredTenantStorages(projectConfig).map(storage => [storage.id, storage])
        );

        // Missing, or declared by another component: either way its database is no longer this one.
        const dropped = deployed.filter(storage => !storage.isKeptBy(declared.get(storage.id)));
        const unretired = dropped.filter(storage => !storage.retired);
        if (!unretired.length) {
            await this.warnAboutProtectedClusters(dropped);
            return;
        }

        const removed = unretired.filter(storage => !declared.has(storage.id));
        const reasons = removed.length
            ? [
                  removed.length === 1
                      ? `Storage ${idsOf(removed)} was removed but not retired.`
                      : `Storages ${idsOf(removed)} were removed but not retired.`
              ]
            : [];
        for (const storage of unretired) {
            const replacement = declared.get(storage.id);
            if (replacement) {
                reasons.push(
                    `Storage \`${storage.id}\` of ${storage.component} is now declared by ${replacement.component}, but wasn't retired.`
                );
            }
        }
        throw GracefulError.from(
            new Error(reasons.join(" ")),
            [
                "Tenants may still run on it: each one keeps its storage's id in its settings.",
                "",
                "Your options:",
                "• To keep it, put its %s back in your %s config file.",
                "• To remove or replace it, first move its tenants to another storage, mark it %s and deploy, then remove or replace it and deploy again.",
                "  A retired storage is offered to no new tenant, and its database stays until you remove it.",
                `  ${PRODUCTION_PROTECTION_NOTE}`
            ].join("\n"),
            componentsOf(unretired),
            "webiny.config.tsx",
            "retired"
        );
    }

    /** Retired storages removed or replaced in production: their clusters are still protected. */
    private async warnAboutProtectedClusters(dropped: TenantStorage[]): Promise<void> {
        const retired = dropped.filter(storage => storage.ownsCluster());
        if (!retired.length) {
            return;
        }
        const { env } = this.projectSdkParamsService.get();
        const productionEnvironments = await this.getProductionEnvironments.execute();
        if (!productionEnvironments.includes(env)) {
            return;
        }
        const ids = idsOf(retired);
        this.ui.warning(
            `Removing retired ${retired.length === 1 ? "storage" : "storages"} ${ids}. ${PRODUCTION_PROTECTION_NOTE}`
        );
    }
}

/**
 * What a production removal needs that retiring doesn't do. `CorePostgres` protects the cluster and
 * its secret with Pulumi `protect`, and the cluster with `deletionProtection`.
 */
const PRODUCTION_PROTECTION_NOTE =
    "In production its cluster stays protected after it is retired: before the deploy that removes it, " +
    "lift the protection by hand (`pulumi state unprotect` on its cluster and its secret, and " +
    "turn off the cluster's deletion protection in RDS), or Pulumi refuses to delete it and the deploy fails.";

export const EnsureStoragesNotRemoved = CoreBeforeDeploy.createImplementation({
    implementation: EnsureStoragesNotRemovedImpl,
    dependencies: [
        CoreStackOutputService,
        GetProjectConfigService,
        ProjectSdkParamsService,
        GetProductionEnvironments,
        UiService
    ]
});
