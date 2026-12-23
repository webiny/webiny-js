import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { GracefulError } from "@webiny/project";
import { DefaultStorage } from "~/pulumi/apps/extensions/DefaultStorage.js";

export class RefuseDynamoDbWithPostgresImpl implements CoreBeforeDeploy.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute() {
        const projectConfig = await this.getProjectConfigService.execute();
        const postgres = DefaultStorage.findPostgresNextToDynamoDb(projectConfig);
        if (!postgres) {
            return;
        }

        throw GracefulError.from(
            new Error(
                `Cannot deploy DynamoDB and ${postgres.family} together as the main storage.`
            ),
            [
                "A project runs on one main storage, and your config declares two: %s and %s.",
                "",
                "Remove one of them from your %s config file. If the project is already deployed, keep the one it runs on.",
                "To place tenants on Postgres next to a DynamoDB main storage, declare the Postgres database with %s instead."
            ].join("\n"),
            DefaultStorage.DYNAMO_DB_COMPONENT,
            postgres.nameInHint(),
            "webiny.config.tsx",
            "<Infra.TenantStorage.*>"
        );
    }
}

export const RefuseDynamoDbWithPostgres = CoreBeforeDeploy.createImplementation({
    implementation: RefuseDynamoDbWithPostgresImpl,
    dependencies: [GetProjectConfigService]
});
