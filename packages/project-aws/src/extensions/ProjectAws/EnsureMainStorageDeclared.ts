import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { DefaultStorage } from "~/pulumi/apps/extensions/DefaultStorage.js";

export class EnsureMainStorageDeclaredImpl implements CoreBeforeDeploy.Interface {
    constructor(
        private coreStackOutputService: CoreStackOutputService.Interface,
        private getProjectConfigService: GetProjectConfigService.Interface
    ) {}

    async execute() {
        const projectConfig = await this.getProjectConfigService.execute();
        const output = await this.coreStackOutputService.execute();
        DefaultStorage.fromProjectConfig(projectConfig, DefaultStorage.fromDeployedOutput(output));
    }
}

export const EnsureMainStorageDeclared = CoreBeforeDeploy.createImplementation({
    implementation: EnsureMainStorageDeclaredImpl,
    dependencies: [CoreStackOutputService, GetProjectConfigService]
});
