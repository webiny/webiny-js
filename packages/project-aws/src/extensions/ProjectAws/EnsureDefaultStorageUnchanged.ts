import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { DefaultStorage } from "~/pulumi/apps/extensions/DefaultStorage.js";
import { DefaultStorageMove } from "~/pulumi/apps/extensions/DefaultStorageMove.js";
import { getDeclaredTenantStorages } from "~/pulumi/apps/extensions/getTenantStoragesFromExtension.js";

/**
 * A deployed project's default storage can't move to a tenant storage, from one, or between two:
 * the root tenant and every tenant's record are in it, and nothing copies them yet. Compares the
 * default storage the core was deployed with (its stack output) with the one the config declares. So
 * setting `default` on a deployed project, moving it, clearing it, and removing, retiring or
 * replacing the storage that has it are all refused. A first deploy has nothing to compare.
 *
 * It runs before the other checks on a deployed core, so theirs never tell someone to retire the
 * default storage. A change between two main storages is left to them.
 */
export class EnsureDefaultStorageUnchangedImpl implements CoreBeforeDeploy.Interface {
    constructor(
        private coreStackOutputService: CoreStackOutputService.Interface,
        private getProjectConfigService: GetProjectConfigService.Interface
    ) {}

    async execute() {
        const output = await this.coreStackOutputService.execute();
        if (!output?.databaseSetup) {
            return;
        }

        const projectConfig = await this.getProjectConfigService.execute();
        const deployed = DefaultStorage.fromDeployedOutput(output);
        const move = DefaultStorageMove.find({
            deployed,
            configured: DefaultStorage.findInProjectConfig(projectConfig),
            tenantStorages: getDeclaredTenantStorages(projectConfig),
            dynamoDbLines: DefaultStorage.dynamoDbLinesToAdd(projectConfig, deployed)
        });
        if (move) {
            throw move.toError();
        }
    }
}

export const EnsureDefaultStorageUnchanged = CoreBeforeDeploy.createImplementation({
    implementation: EnsureDefaultStorageUnchangedImpl,
    dependencies: [CoreStackOutputService, GetProjectConfigService]
});
