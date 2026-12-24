import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { GracefulError } from "@webiny/project";
import { DefaultStorage } from "~/pulumi/apps/extensions/DefaultStorage.js";

const POSTGRES = DefaultStorage.POSTGRES_SETUP;

/**
 * A core deployed with DynamoDB can't move to Postgres in place, nor the other way round: the data
 * lives in a different database. Compares the database setup the core was deployed with (its stack
 * output) with the one the project config now asks for. A first deploy has nothing to compare.
 *
 * Rendered by `ProjectAws`, not by `<Infra.Core.AuroraPostgres />`, so it also runs when
 * `<Infra.Core.AuroraPostgres />` is removed from a project that was deployed with it.
 *
 * Its hint names the Postgres component involved: the one the core was deployed with (its
 * `defaultStorageComponent` output; `<Infra.Core.AuroraPostgres />` on a core deployed before that
 * output existed), or the one the config now adds.
 *
 * A Postgres core whose config declares no storage at all is refused here too, so the hint names its
 * own component. `EnsureMainStorageDeclared`, which runs next, asks for `<Infra.Core.DynamoDb />`.
 */
export class EnsurePostgresSetupUnchangedImpl implements CoreBeforeDeploy.Interface {
    constructor(
        private coreStackOutputService: CoreStackOutputService.Interface,
        private getProjectConfigService: GetProjectConfigService.Interface
    ) {}

    async execute() {
        const output = await this.coreStackOutputService.execute();
        const deployedSetup = output?.databaseSetup;
        if (!deployedSetup) {
            return;
        }

        const projectConfig = await this.getProjectConfigService.execute();
        const configured = DefaultStorage.findInProjectConfig(projectConfig);

        const wasPostgres = deployedSetup === POSTGRES;
        const isPostgres = configured?.isPostgres() ?? false;
        if (wasPostgres === isPostgres) {
            return;
        }

        const deployed = DefaultStorage.fromDeployedOutput(output);
        const component = DefaultStorage.postgresComponentOf(isPostgres ? configured : deployed);

        let changeBack = `add ${component}`;
        if (isPostgres) {
            const dynamoDb = DefaultStorage.dynamoDbLinesToAdd(projectConfig, deployed);
            changeBack = `remove ${component} and add ${dynamoDb}`;
        } else if (configured) {
            changeBack = `remove ${DefaultStorage.DYNAMO_DB_COMPONENT} and add ${component}`;
        }

        const error = isPostgres
            ? new Error(
                  `Cannot deploy with Postgres. The Core application was deployed with the "${deployedSetup}" database setup.`
              )
            : new Error(
                  `Cannot deploy without Postgres. The Core application was deployed with the "${POSTGRES}" database setup.`
              );

        throw GracefulError.from(
            error,
            [
                "Once a project is deployed, it can't switch between %s and %s.",
                "",
                "Your options:",
                "• To switch, destroy the project and deploy it again from scratch.",
                "• To keep the current database, change your %s config file back (%s)."
            ].join("\n"),
            "DynamoDB",
            "Postgres",
            "webiny.config.tsx",
            changeBack
        );
    }
}

export const EnsurePostgresSetupUnchanged = CoreBeforeDeploy.createImplementation({
    implementation: EnsurePostgresSetupUnchangedImpl,
    dependencies: [CoreStackOutputService, GetProjectConfigService]
});
