import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { MainStorages } from "@webiny/project/mainStorage/index.js";
import { DeclaredStorages } from "@webiny/project/tenantStorages/index.js";
import { getDeclaredTenantStorages } from "~/pulumi/apps/extensions/getTenantStoragesFromExtension.js";

export class RefuseSecondMainStorageImpl implements CoreBeforeDeploy.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute() {
        const projectConfig = await this.getProjectConfigService.execute();
        const storages = DeclaredStorages.from({
            mainStorages: MainStorages.fromProjectConfig(projectConfig),
            tenantStorages: getDeclaredTenantStorages(projectConfig)
        });
        storages.assertOneDefault();
    }
}

export const RefuseSecondMainStorage = CoreBeforeDeploy.createImplementation({
    implementation: RefuseSecondMainStorageImpl,
    dependencies: [GetProjectConfigService]
});
