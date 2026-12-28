import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import {
    GetProductionEnvironments,
    GetProjectConfigService,
    ProjectSdkParamsService
} from "@webiny/project/abstractions/index.js";
import { DefaultStorage } from "~/pulumi/apps/extensions/DefaultStorage.js";
import { assertPostgresNetwork } from "./assertPostgresNetwork.js";

/**
 * Stops `deploy core` when `<Infra.Core.AuroraPostgres />` is combined with settings it can't run
 * with:
 *
 * - no VPC: the database sits in private subnets, and the functions reach Secrets Manager through
 *   the VPC's NAT gateway. Production environments get a VPC by default, so this only asks for
 *   `<Infra.Vpc enabled />` elsewhere. Postgres never turns the VPC on by itself, because the NAT
 *   gateway costs money.
 * - an existing VPC without `postgresVpcConfig`: there's no subnet or security group to put the
 *   database in.
 * - OpenSearch, and blue-green deployments (which bring the Sync System): both are DynamoDB-only.
 */
export class ValidatePostgresBeforeCoreDeployImpl implements CoreBeforeDeploy.Interface {
    constructor(
        private getProjectConfigService: GetProjectConfigService.Interface,
        private projectSdkParamsService: ProjectSdkParamsService.Interface,
        private getProductionEnvironments: GetProductionEnvironments.Interface
    ) {}

    async execute() {
        const projectConfig = await this.getProjectConfigService.execute();
        const { env } = this.projectSdkParamsService.get();
        const productionEnvironments = await this.getProductionEnvironments.execute();
        const isProduction = productionEnvironments.includes(env);

        assertPostgresNetwork({
            projectConfig,
            isProduction,
            component: DefaultStorage.AURORA_POSTGRES_COMPONENT
        });
        DefaultStorage.fromProjectConfig(projectConfig).assertNoDynamoDbOnlySettings(projectConfig);
    }
}

export const ValidatePostgresBeforeCoreDeploy = CoreBeforeDeploy.createImplementation({
    implementation: ValidatePostgresBeforeCoreDeployImpl,
    dependencies: [GetProjectConfigService, ProjectSdkParamsService, GetProductionEnvironments]
});
