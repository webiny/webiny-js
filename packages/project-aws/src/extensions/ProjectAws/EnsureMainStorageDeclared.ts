import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { DefaultStorage } from "~/pulumi/apps/extensions/DefaultStorage.js";

export class EnsureMainStorageDeclaredImpl implements CoreBeforeDeploy.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute() {
        const projectConfig = await this.getProjectConfigService.execute();
        DefaultStorage.fromProjectConfig(projectConfig);
    }
}

export const EnsureMainStorageDeclared = CoreBeforeDeploy.createImplementation({
    implementation: EnsureMainStorageDeclaredImpl,
    dependencies: [GetProjectConfigService]
});
