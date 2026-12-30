import { ApiBeforeWatch } from "@webiny/project/abstractions/index.js";
import { WatchLocalFilesService } from "@webiny/project-aws/abstractions/index.js";
import { LAMBDA_SUPABASE_CA, SUPABASE_CA_SOURCE } from "./supabaseCa.js";

/**
 * Watching the API on AWS replaces the deployed functions with forwarders and runs every request on
 * the developer's machine, with the deployed function's env. The shared pooler is reachable from
 * there, but the functions verify it with the CA certificate in their deployed code
 * (`WEBINY_PG_SSL_CA=/var/task/supabase-ca.pem`, in the default storage's settings and in each
 * Supabase tenant storage's entry in the storages' secret), which isn't on the machine, and watch's own build starts with an
 * empty build folder. So the watch session points that path at this package's copy of the
 * certificate: the same file the api build copies into the functions.
 */
export class UseLocalSupabaseCaInApiWatchImpl implements ApiBeforeWatch.Interface {
    constructor(private watchLocalFilesService: WatchLocalFilesService.Interface) {}

    async execute() {
        this.watchLocalFilesService.set(LAMBDA_SUPABASE_CA, SUPABASE_CA_SOURCE);
    }
}

export const UseLocalSupabaseCaInApiWatch = ApiBeforeWatch.createImplementation({
    implementation: UseLocalSupabaseCaInApiWatchImpl,
    dependencies: [WatchLocalFilesService]
});
