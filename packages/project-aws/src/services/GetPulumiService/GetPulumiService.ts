import { createImplementation } from "@webiny/di";
import { GetProjectService } from "@webiny/project/abstractions/index.js";
import { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import { GetPulumiService } from "~/abstractions/services/GetPulumiService.js";
import {
    serializeProjectSdkContext,
    WBY_PROJECT_SDK_CONTEXT
} from "@webiny/project/utils/index.js";

export class DefaultGetPulumiService implements GetPulumiService.Interface {
    constructor(
        private readonly getProjectService: GetProjectService.Interface,
        private readonly projectSdkParamsService: ProjectSdkParamsService.Interface
    ) {}

    async execute(params: GetPulumiService.Params = {}) {
        const project = this.getProjectService.execute();
        const { app, pulumiOptions = {} } = params;

        let cwd;
        if (app) {
            cwd = app.paths.workspaceFolder.toString();
        }

        const sdkParams = this.projectSdkParamsService.get();
        const contextEnv = {
            [WBY_PROJECT_SDK_CONTEXT]: serializeProjectSdkContext(sdkParams)
        };

        const mergedExeca = {
            ...pulumiOptions.execa,
            cwd,
            env: {
                ...pulumiOptions.execa?.env,
                ...contextEnv
            }
        };

        // Loaded here rather than at the top of the file. This service is registered for every
        // command, and the Pulumi SDK is only needed by the commands that run Pulumi.
        const { Pulumi } = await import("@webiny/pulumi-sdk");

        return Pulumi.create({
            ...pulumiOptions,
            execa: mergedExeca,
            pulumiFolder: project.paths.dotWebinyFolder.toString(),
            plugin: { name: "aws", packageName: "@pulumi/aws" }
        });
    }
}

export const getPulumiService = createImplementation({
    abstraction: GetPulumiService,
    implementation: DefaultGetPulumiService,
    dependencies: [GetProjectService, ProjectSdkParamsService]
});
