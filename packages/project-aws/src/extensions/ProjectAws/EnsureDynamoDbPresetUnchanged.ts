import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { GracefulError } from "@webiny/project";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import { DefaultStorage } from "~/pulumi/apps/extensions/DefaultStorage.js";

/**
 * DynamoDB and DynamoDB + OpenSearch are two presets, chosen at the first deploy: each stores data
 * differently, so a deployed project can't add OpenSearch or remove it. Compares the preset the core
 * was deployed with (its stack output) with the one the project config declares.
 *
 * Rendered by `ProjectAws`, not by `<Infra.Core.OpenSearch />`, so it also runs when that line is
 * removed.
 *
 * It only compares the two presets. A config without DynamoDB is left to
 * `EnsurePostgresSetupUnchanged` and `EnsureMainStorageDeclared`, which run before it on a core deploy.
 */
export class EnsureDynamoDbPresetUnchangedImpl implements CoreBeforeDeploy.Interface {
    constructor(
        private coreStackOutputService: CoreStackOutputService.Interface,
        private getProjectConfigService: GetProjectConfigService.Interface
    ) {}

    async execute() {
        const output = await this.coreStackOutputService.execute();
        const deployed = DefaultStorage.fromDeployedOutput(output);
        if (!deployed?.isDynamoDb()) {
            return;
        }

        const projectConfig = await this.getProjectConfigService.execute();
        const configured = this.getConfigured(projectConfig, deployed);
        if (!configured?.isDynamoDb() || configured.hasSameSetupAs(deployed)) {
            return;
        }

        const isRemoved = deployed.hasOpenSearch();

        throw GracefulError.from(
            new Error(
                isRemoved
                    ? "Cannot deploy without OpenSearch. The Core application was deployed with DynamoDB + OpenSearch."
                    : "Cannot deploy with OpenSearch. The Core application was deployed with DynamoDB only."
            ),
            [
                "%s and %s store data differently, so a deployed project can't switch between them.",
                "",
                "Your options:",
                isRemoved
                    ? "• To keep the current database, put %s back in your %s config file."
                    : "• To keep the current database, remove %s from your %s config file.",
                "• To switch, destroy the project and deploy it again from scratch.",
                "",
                "Learn more: https://webiny.link/deploy-diff-db-setup"
            ].join("\n"),
            "DynamoDB",
            "DynamoDB + OpenSearch",
            DefaultStorage.OPENSEARCH_COMPONENT,
            "webiny.config.tsx"
        );
    }

    /** The storage the config declares, for a core that was `deployed` with a DynamoDB preset. */
    protected getConfigured(
        projectConfig: IProjectConfigModel,
        _deployed: DefaultStorage
    ): DefaultStorage | undefined {
        return DefaultStorage.findInProjectConfig(projectConfig);
    }
}

export const EnsureDynamoDbPresetUnchanged = CoreBeforeDeploy.createImplementation({
    implementation: EnsureDynamoDbPresetUnchangedImpl,
    dependencies: [CoreStackOutputService, GetProjectConfigService]
});
