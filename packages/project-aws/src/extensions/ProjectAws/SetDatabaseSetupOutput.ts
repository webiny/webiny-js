import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { CorePulumi } from "@webiny/project-extensions-aws/abstractions/features/pulumi/index.js";
import type { CorePulumiApp } from "~/pulumi/apps/core/createCorePulumiApp.js";
import { DefaultStorage } from "~/pulumi/apps/extensions/DefaultStorage.js";

/**
 * Records the default storage in the core stack's output: its database setup (`databaseSetup`),
 * and its family and component (`defaultStorageFamily`, `defaultStorageComponent`), which the next
 * core or API deploy compares with the config (`EnsurePostgresSetupUnchanged`,
 * `EnsureDynamoDbPresetUnchanged`, `WarnOnDefaultStorageChange`). A tenant storage marked with
 * `default` is recorded as such in the `storages` output too (`AddTenantStorages`), which
 * `EnsureDefaultStorageUnchanged` compares.
 */
class SetDatabaseSetupOutputImpl implements CorePulumi.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute(app: CorePulumiApp): Promise<void> {
        const projectConfig = await this.getProjectConfigService.execute();
        app.addOutputs(DefaultStorage.fromProjectConfig(projectConfig).toOutputs());
    }
}

export const SetDatabaseSetupOutput = CorePulumi.createImplementation({
    implementation: SetDatabaseSetupOutputImpl,
    dependencies: [GetProjectConfigService]
});
