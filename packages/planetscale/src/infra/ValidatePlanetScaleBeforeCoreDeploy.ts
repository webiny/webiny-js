import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { GracefulError } from "@webiny/project";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import { AuroraPostgresCluster } from "@webiny/project-extensions-aws/extensions/AuroraPostgresCluster.js";
import { getOsConfigFromExtension } from "@webiny/project-aws/pulumi/apps/extensions/getOsConfigFromExtension.js";
import { getBgDeploymentsConfigFromExtension } from "@webiny/project-aws/pulumi/apps/extensions/getBgDeploymentsConfigFromExtension.js";
import { PLANETSCALE_COMPONENT, PLANETSCALE_TENANT_STORAGE_COMPONENT } from "~/params.js";
import { PlanetScaleConfig, PlanetScaleTenantStorage } from "./PlanetScaleConfig.js";
import { PlanetScaleDatabases } from "./PlanetScaleDatabases.js";

const CONFIG_FILE = "webiny.config.tsx";

/*
 * `<Infra.Supabase />`'s and `<Infra.TenantStorage.Supabase>`'s types, by name: this package doesn't
 * depend on `@webiny/supabase`. Reading a type the config doesn't have gives an empty list, whether
 * its definition is loaded or not.
 */
const SUPABASE_EXTENSION_TYPE = "Infra/Supabase";
const SUPABASE_TENANT_STORAGE_EXTENSION_TYPE = "Infra/TenantStorage/Supabase";

const refuse = (message: string, reason: string, other: string) => {
    return GracefulError.from(
        new Error(message),
        [reason, "", "Remove %s, or remove %s, from your %s config file."].join("\n"),
        other,
        PLANETSCALE_COMPONENT,
        CONFIG_FILE
    );
};

/**
 * Stops `deploy core` (and, through `ValidatePlanetScaleBeforeApiDeploy`, `deploy api` on its own)
 * when the project's PlanetScale databases (`<Infra.PlanetScale />` and each
 * `<Infra.TenantStorage.PlanetScale>`) are combined with settings they can't run with:
 *
 * - `<Infra.PlanetScale />` with `<Infra.AuroraPostgres />` or `<Infra.Supabase />`: the API runs on
 *   one default database. Both external providers render the one `ExternalPostgres`, so without
 *   this the later one would win and both would connect the same functions;
 * - `<Infra.PlanetScale />` with OpenSearch, or with blue-green deployments (which bring the Sync
 *   System): both are DynamoDB-only. A PlanetScale tenant storage is fine next to them: only the
 *   default storage runs on DynamoDB + OpenSearch;
 * - any of them with any Supabase database (`<Infra.Supabase />`, `<Infra.TenantStorage.Supabase>`):
 *   each package gives the schema-setup function an IAM role of its own, which may read only its
 *   own databases' passwords, and a function has one role. The later package's would win, and the
 *   schema setup couldn't log in to the other's databases, so the deploy would fail half-way;
 * - two of them in the same branch and schema, or one role pair in two schemas
 *   (`PlanetScaleDatabases.assertApart`).
 *
 * Tenant storages of any kind may sit next to either default. Their ids, the storages line and the
 * removal guard are `@webiny/project-aws`'s, for every kind of storage alike. Unlike Aurora, none of
 * them needs a VPC: the functions reach the branch's host over the internet (through the VPC's NAT
 * gateway when they are in one).
 */
export class ValidatePlanetScaleBeforeCoreDeployImpl implements CoreBeforeDeploy.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute() {
        const projectConfig = await this.getProjectConfigService.execute();

        if (PlanetScaleConfig.fromProjectConfig(projectConfig)) {
            this.assertDefaultStorage(projectConfig);
        }

        this.assertNoSupabase(projectConfig);

        PlanetScaleDatabases.fromProjectConfig(projectConfig).assertApart();
    }

    /*
     * Runs after `assertDefaultStorage`, which names the two default storages more precisely. Only
     * with a PlanetScale database: the step runs whenever one of this package's components is in
     * the config, but a test may call it on any config.
     */
    private assertNoSupabase(projectConfig: IProjectConfigModel) {
        const planetScale = PlanetScaleConfig.fromProjectConfig(projectConfig)
            ? PLANETSCALE_COMPONENT
            : PlanetScaleTenantStorage.allFromProjectConfig(projectConfig).length
              ? PLANETSCALE_TENANT_STORAGE_COMPONENT
              : undefined;
        if (!planetScale) {
            return;
        }
        const supabase = projectConfig.extensionsByType(SUPABASE_EXTENSION_TYPE).length
            ? "<Infra.Supabase />"
            : projectConfig.extensionsByType(SUPABASE_TENANT_STORAGE_EXTENSION_TYPE).length
              ? "<Infra.TenantStorage.Supabase>"
              : undefined;
        if (!supabase) {
            return;
        }
        throw GracefulError.from(
            new Error("Cannot deploy Supabase and PlanetScale databases in one project."),
            [
                "The schema setup runs with one IAM role, and each package gives it a role that can read only its own databases' passwords: it couldn't set up the other's databases.",
                "",
                "Put every external Postgres storage of the project on one provider: remove the Supabase ones (%s), or the PlanetScale ones (%s), from your %s config file."
            ].join("\n"),
            supabase,
            planetScale,
            CONFIG_FILE
        );
    }

    private assertDefaultStorage(projectConfig: IProjectConfigModel) {
        if (projectConfig.extensionsByType(AuroraPostgresCluster).length) {
            throw refuse(
                "Cannot deploy PlanetScale and Aurora Postgres together.",
                "The API runs on one default database: PlanetScale or an Aurora cluster. Use <Infra.TenantStorage.PlanetScale> for a PlanetScale database next to an Aurora default.",
                "<Infra.AuroraPostgres />"
            );
        }

        if (projectConfig.extensionsByType(SUPABASE_EXTENSION_TYPE).length) {
            throw refuse(
                "Cannot deploy PlanetScale and Supabase together.",
                "The API runs on one default database: PlanetScale or Supabase. A project's external Postgres databases, tenant storages included, can't mix the two providers.",
                "<Infra.Supabase />"
            );
        }

        if (getOsConfigFromExtension(projectConfig)) {
            throw refuse(
                "Cannot deploy Postgres with OpenSearch enabled.",
                "OpenSearch only works with the DynamoDB database setup.",
                "<Infra.OpenSearch enabled />"
            );
        }

        const bgDeploymentsConfig = getBgDeploymentsConfigFromExtension(projectConfig);
        if (bgDeploymentsConfig && bgDeploymentsConfig.enabled) {
            throw refuse(
                "Cannot deploy Postgres with blue-green deployments.",
                "Blue-green deployments and the Sync System only work with the DynamoDB database setup.",
                "<Infra.BlueGreenDeployments enabled />"
            );
        }
    }
}

export const ValidatePlanetScaleBeforeCoreDeploy = CoreBeforeDeploy.createImplementation({
    implementation: ValidatePlanetScaleBeforeCoreDeployImpl,
    dependencies: [GetProjectConfigService]
});
