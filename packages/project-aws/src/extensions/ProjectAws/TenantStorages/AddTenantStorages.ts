import * as pulumi from "@pulumi/pulumi";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { type IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import { CorePulumi } from "@webiny/project-extensions-aws/abstractions/features/pulumi/index.js";
import type { CorePulumiApp } from "~/pulumi/apps/core/createCorePulumiApp.js";
import { CorePostgres } from "~/pulumi/apps/core/CorePostgres.js";
import { getPostgresNetwork } from "~/extensions/Postgres/AddCorePostgres.js";
import {
    getExternalTenantStoragesFromExtension,
    getTenantStoragesFromExtension
} from "~/pulumi/apps/extensions/getTenantStoragesFromExtension.js";
import { getVpcConfigFromExtension } from "~/pulumi/apps/extensions/getVpcConfigFromExtension.js";

/** The prefix of a storage's resource names. Part of their Pulumi names: it never changes. */
export const tenantStorageNamePrefix = (id: string) => `storage-${id}-`;

export interface AddTenantStorageClustersOptions {
    /* The engine version of a new cluster. Default: the latest 17.x, looked up in AWS. */
    getEngineVersion?: () => pulumi.Input<string>;
}

/**
 * Adds a cluster to the core app for every `<Infra.Core.TenantStorage.AuroraPostgres>`, retired
 * ones included (a retired storage keeps its database), and writes the `storages` output: each
 * storage's record (`TenantStorage.toOutput`: id, label, `retired`, family and component), and its
 * cluster's connection outputs. Then every external
 * storage (`ExternalTenantStorage`), with `external: true` and no connection: the core creates
 * nothing for it, and its provider gives the API its connection. They are in the output so the next
 * deploy refuses to drop one that wasn't retired (`EnsureStoragesNotRemoved`). Without declarations
 * it writes an empty list.
 *
 * Each cluster is `CorePostgres` with the resource names prefixed by the storage's id, in the same
 * network as `<Infra.Core.AuroraPostgres />` would use, and with the same production protections:
 * Pulumi `protect`, deletion protection, 35 days of backups that outlive the cluster with a final
 * snapshot, and the secret's 7-day recovery window.
 */
export const addTenantStorageClusters = (
    app: CorePulumiApp,
    projectConfig: IProjectConfigModel,
    options: AddTenantStorageClustersOptions = {}
) => {
    const storages = getTenantStoragesFromExtension(projectConfig);
    const external = getExternalTenantStoragesFromExtension(projectConfig).map(storage =>
        storage.toOutput()
    );
    if (!storages.length) {
        app.addOutputs({ storages: external });
        return;
    }

    const network = getPostgresNetwork(app, getVpcConfigFromExtension(projectConfig));

    const clusters = storages.map(storage => {
        // Not `app.addModule`: an app holds one instance of a module, and there is one per storage.
        const cluster = CorePostgres.run(app, {
            ...storage.cluster,
            network,
            protect: app.env.isProduction,
            namePrefix: tenantStorageNamePrefix(storage.id),
            description: `the Webiny tenant storage "${storage.id}"`,
            getEngineVersion: options.getEngineVersion
        });
        return pulumi.output({
            pgProxyHost: undefined,
            ...storage.toOutput(),
            ...cluster.outputs
        });
    });

    app.addOutputs({
        storages: pulumi.all([...clusters, ...external] as Array<pulumi.Input<object>>)
    });
};

/**
 * The core app's tenant storages (`addTenantStorageClusters`). Rendered by `ProjectAws`, so the
 * `storages` output is written on every deploy, declarations or not.
 */
export class AddTenantStoragesImpl implements CorePulumi.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute(app: CorePulumiApp) {
        addTenantStorageClusters(app, await this.getProjectConfigService.execute());
    }
}

export const AddTenantStorages = CorePulumi.createImplementation({
    implementation: AddTenantStoragesImpl,
    dependencies: [GetProjectConfigService]
});
