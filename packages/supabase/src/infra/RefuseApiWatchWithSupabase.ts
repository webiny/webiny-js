import { ApiBeforeWatch } from "@webiny/project/abstractions/index.js";
import { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import { GracefulError } from "@webiny/project";

/**
 * Watching the API on AWS replaces the deployed functions with forwarders and runs every request on
 * the developer's machine, with the deployed function's env. With `<Infra.Supabase />` the pooler is
 * reachable from there, but the env's CA certificate (`WEBINY_PG_SSL_CA`) is a path in the deployed
 * functions' code, which isn't on the machine. Watch is refused before anything is built or
 * replaced.
 */
export class RefuseApiWatchWithSupabaseImpl implements ApiBeforeWatch.Interface {
    constructor(private projectSdkParamsService: ProjectSdkParamsService.Interface) {}

    async execute() {
        const error = new Error(`Cannot watch the API of a project that uses Supabase.`);
        const sdkParams = this.projectSdkParamsService.get();
        const cmd = `yarn webiny deploy api --env ${sdkParams.env}`;

        throw GracefulError.from(
            error,
            [
                "Watch isn't supported with %s yet: the functions verify the database with",
                "the CA certificate in their deployed code, which isn't on your machine. To try",
                "your changes, deploy them instead by running: %s."
            ].join(" "),
            "Supabase (<Infra.Supabase />, <Infra.TenantStorage.Supabase>)",
            cmd
        );
    }
}

export const RefuseApiWatchWithSupabase = ApiBeforeWatch.createImplementation({
    implementation: RefuseApiWatchWithSupabaseImpl,
    dependencies: [ProjectSdkParamsService]
});
