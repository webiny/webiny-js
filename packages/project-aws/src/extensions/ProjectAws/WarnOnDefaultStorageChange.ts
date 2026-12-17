import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
import {
    GetProductionEnvironments,
    GetProjectConfigService,
    ProjectSdkParamsService,
    UiService
} from "@webiny/project/abstractions/index.js";
import { DefaultStorage } from "~/pulumi/apps/extensions/DefaultStorage.js";

/**
 * Switching the default storage (Aurora Postgres to Supabase Postgres, say) is allowed: it is the
 * operator's call. But it moves no data, and the core deploy removes what the old storage needed.
 * So when the Postgres family the config now picks differs from the one the core was deployed
 * with, the deploy goes ahead with a warning that says so.
 *
 * A switch between DynamoDB and Postgres never gets here: `EnsurePostgresSetupUnchanged` refuses it
 * first. DynamoDB ↔ DynamoDB + OpenSearch gets no warning: DynamoDB stays the primary store in both,
 * and OpenSearch only adds an index, so "no data is moved" would be false.
 */
export class WarnOnDefaultStorageChangeImpl implements CoreBeforeDeploy.Interface {
    constructor(
        private coreStackOutputService: CoreStackOutputService.Interface,
        private getProjectConfigService: GetProjectConfigService.Interface,
        private projectSdkParamsService: ProjectSdkParamsService.Interface,
        private getProductionEnvironments: GetProductionEnvironments.Interface,
        private ui: UiService.Interface
    ) {}

    async execute() {
        const output = await this.coreStackOutputService.execute();
        const deployed = DefaultStorage.fromDeployedOutput(output);
        if (!deployed) {
            return;
        }

        const projectConfig = await this.getProjectConfigService.execute();
        const configured = DefaultStorage.fromProjectConfig(projectConfig);
        if (
            !deployed.isPostgres() ||
            !configured.isPostgres() ||
            configured.hasSameFamilyAs(deployed)
        ) {
            return;
        }

        const lines = [
            `The default storage changes from ${deployed.family} to ${configured.family}. No data is moved: the API starts on what is in ${configured.family}, and tenants on the default storage don't see their ${deployed.family} data any more.`
        ];

        if (deployed.isAurora()) {
            const { env } = this.projectSdkParamsService.get();
            const productionEnvironments = await this.getProductionEnvironments.execute();
            lines.push(
                productionEnvironments.includes(env)
                    ? `In production the core's Aurora cluster stays protected: this deploy fails when it tries to delete it, until you lift the protection by hand (\`pulumi state unprotect\` on the cluster and its secret, and the cluster's deletion protection in RDS). Back up its data first.`
                    : `In this non-production environment, this core deploy deletes the core's Aurora cluster, which nothing uses any more, with its data and no final snapshot. Back up its data first if you need it.`
            );
        }

        this.ui.warning(lines.join(" "));
    }
}

export const WarnOnDefaultStorageChange = CoreBeforeDeploy.createImplementation({
    implementation: WarnOnDefaultStorageChangeImpl,
    dependencies: [
        CoreStackOutputService,
        GetProjectConfigService,
        ProjectSdkParamsService,
        GetProductionEnvironments,
        UiService
    ]
});
