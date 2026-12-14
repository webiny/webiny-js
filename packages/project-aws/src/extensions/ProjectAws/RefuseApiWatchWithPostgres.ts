import { ApiBeforeWatch } from "@webiny/project/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import { GracefulError } from "@webiny/project";
import {
    getPostgresConfigFromExtension,
    SupabaseDatabaseConfig
} from "~/pulumi/apps/extensions/getPostgresConfigFromExtension.js";

/**
 * Watching the API on AWS replaces the deployed functions with forwarders and runs every request
 * on the developer's machine, with the deployed function's env. With `<Infra.AuroraPostgres />`
 * that env points at Aurora in the VPC's private subnets, which the machine can't reach, so every
 * request would time out. Watch is refused before anything is built or replaced.
 *
 * With `<Infra.Supabase />` the database is reachable, but the env's CA certificate is a path in the
 * deployed code, so watch is refused too, with that reason.
 *
 * Unconditional: `--no-deployment-checks` doesn't skip it, because watch can't work at all.
 */
export class RefuseApiWatchWithPostgresImpl implements ApiBeforeWatch.Interface {
    constructor(
        private getProjectConfigService: GetProjectConfigService.Interface,
        private projectSdkParamsService: ProjectSdkParamsService.Interface
    ) {}

    async execute() {
        const projectConfig = await this.getProjectConfigService.execute();
        const postgres = getPostgresConfigFromExtension(projectConfig);
        if (!postgres) {
            return;
        }

        const error = new Error(`Cannot watch the API of a project that uses Postgres on AWS.`);
        const sdkParams = this.projectSdkParamsService.get();
        const cmd = `yarn webiny deploy api --env ${sdkParams.env}`;

        // The pooler is reachable, but the env points at the CA in the deployed functions' code.
        if (postgres instanceof SupabaseDatabaseConfig) {
            throw GracefulError.from(
                error,
                [
                    "Watch isn't supported with %s yet: the functions verify the database with",
                    "the CA certificate in their deployed code, which isn't on your machine. To try",
                    "your changes, deploy them instead by running: %s."
                ].join(" "),
                "<Infra.Supabase />",
                cmd
            );
        }

        throw GracefulError.from(
            error,
            [
                "Watch isn't supported with %s on AWS: the database is in the VPC's private",
                "subnets, which your machine can't reach. To try your changes, deploy them",
                "instead by running: %s."
            ].join(" "),
            "<Infra.AuroraPostgres />",
            cmd
        );
    }
}

export const RefuseApiWatchWithPostgres = ApiBeforeWatch.createImplementation({
    implementation: RefuseApiWatchWithPostgresImpl,
    dependencies: [GetProjectConfigService, ProjectSdkParamsService]
});
