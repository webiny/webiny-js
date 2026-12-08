import { createImplementation } from "@webiny/di";
import { BuildApp } from "~/abstractions/index.js";
import { BuildAppWorkspaceService } from "~/abstractions/index.js";
import { GetProjectConfigService } from "~/abstractions/index.js";
import { ListPackagesInAppWorkspaceService } from "~/abstractions/index.js";
import { LoggerService } from "~/abstractions/index.js";
import { ValidateProjectConfigService } from "~/abstractions/index.js";
import { PackagesBuilder } from "./PackagesBuilder/PackagesBuilder.js";

export class DefaultBuildApp implements BuildApp.Interface {
    constructor(
        private buildAppWorkspaceService: BuildAppWorkspaceService.Interface,
        private logger: LoggerService.Interface,
        private listPackagesService: ListPackagesInAppWorkspaceService.Interface,
        private getProjectConfigService: GetProjectConfigService.Interface,
        private validateProjectConfigService: ValidateProjectConfigService.Interface
    ) {}

    async execute(params: BuildApp.Params) {
        this.logger.info(`Building "${params.app}" app workspace...`);
        await this.buildAppWorkspaceService.execute(params.app, { forceRebuild: true });

        this.logger.info(`Building "${params.app}" app extensions...`);
        const projectConfig = await this.getProjectConfigService.execute({
            tags: { appName: params.app, runtimeContext: "app-build" },
            renderArgs: params
        });

        await this.validateProjectConfigService.execute(projectConfig);

        for (const extensionType in projectConfig.config) {
            const oneOrMoreExtensions = projectConfig.config[extensionType];
            const extensionsArray = Array.isArray(oneOrMoreExtensions)
                ? [...oneOrMoreExtensions]
                : [oneOrMoreExtensions];

            for (const extensionInstance of extensionsArray) {
                await extensionInstance.build();
            }
        }

        this.logger.info(`Building "${params.app}" app packages...`);
        const packages = await this.listPackagesService.execute(params.app);

        return new PackagesBuilder({
            packages,
            params,
            logger: this.logger
        });
    }
}

export const buildApp = createImplementation({
    abstraction: BuildApp,
    implementation: DefaultBuildApp,
    dependencies: [
        BuildAppWorkspaceService,
        LoggerService,
        ListPackagesInAppWorkspaceService,
        GetProjectConfigService,
        ValidateProjectConfigService
    ]
});
