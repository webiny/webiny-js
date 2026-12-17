import { ApiBeforeWatch, GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { SupabaseDatabases } from "~/infra/SupabaseDatabases.js";

/**
 * In a standalone project, stops `webiny-standalone watch api` before the server starts when the
 * project's Supabase databases share a schema or a role pair (`SupabaseDatabases.assertApart`), as an
 * AWS deploy stops before `deploy core`.
 */
export class ValidateSupabaseBeforeApiWatchImpl implements ApiBeforeWatch.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute() {
        SupabaseDatabases.fromProjectConfig(
            await this.getProjectConfigService.execute()
        ).assertApart();
    }
}

export const ValidateSupabaseBeforeApiWatch = ApiBeforeWatch.createImplementation({
    implementation: ValidateSupabaseBeforeApiWatchImpl,
    dependencies: [GetProjectConfigService]
});
