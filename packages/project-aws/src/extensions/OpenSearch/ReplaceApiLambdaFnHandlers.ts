import path from "path";
import fs from "fs";
import { BuildAppWorkspaceService } from "@webiny/project/abstractions/index.js";
import { GetApp } from "@webiny/project/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { LoggerService } from "@webiny/project/abstractions/index.js";
import { getTemplatesFolderPath } from "~/utils/index.js";
import { hasTenantStorages } from "~/extensions/ProjectAws/TenantStorages/ApplyTenantStoragesApiEntry.js";

class ReplaceApiLambdaFnHandlerDecorator implements BuildAppWorkspaceService.Interface {
    constructor(
        private getApp: GetApp.Interface,
        private getProjectConfigService: GetProjectConfigService.Interface,
        private logger: LoggerService.Interface,
        private decoratee: BuildAppWorkspaceService.Interface
    ) {}

    async execute(appName: GetApp.AppName, options: BuildAppWorkspaceService.Options = {}) {
        const result = await this.decoratee.execute(appName, options);
        // With tenant storages, `ApplyTenantStoragesApiEntry` puts the entry with them in place.
        const projectConfig = await this.getProjectConfigService.execute();
        if (appName === "api" && !hasTenantStorages(projectConfig)) {
            const templatesFolderPath = getTemplatesFolderPath();

            const app = this.getApp.execute("api");

            const appWorkspaceFolderPath = app.paths.workspaceFolder.toString();
            const apiLambdaFnHandlersFolderPath = path.join(
                templatesFolderPath,
                "extensions",
                "OpenSearch",
                "api"
            );

            fs.cpSync(apiLambdaFnHandlersFolderPath, appWorkspaceFolderPath, {
                recursive: true,
                force: true
            });

            this.logger.debug("Replaced API Lambda function handlers with OpenSearch versions.");
        }

        return result;
    }
}

export const ReplaceApiLambdaFnHandlers = BuildAppWorkspaceService.createDecorator({
    decorator: ReplaceApiLambdaFnHandlerDecorator,
    dependencies: [GetApp, GetProjectConfigService, LoggerService]
});
