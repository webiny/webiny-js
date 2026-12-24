import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { MainStorages } from "@webiny/project/mainStorage/index.js";

export class RefuseSecondMainStorageImpl implements CoreBeforeDeploy.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute() {
        MainStorages.fromProjectConfig(await this.getProjectConfigService.execute()).assertOne();
    }
}

export const RefuseSecondMainStorage = CoreBeforeDeploy.createImplementation({
    implementation: RefuseSecondMainStorageImpl,
    dependencies: [GetProjectConfigService]
});
