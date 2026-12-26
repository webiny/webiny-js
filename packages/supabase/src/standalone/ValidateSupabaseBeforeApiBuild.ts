import { ApiBeforeBuild, GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { SupabaseDatabases } from "~/infra/SupabaseDatabases.js";

/**
 * In a standalone project, stops `webiny-standalone build api` (and so the build `serve` runs) when
 * the project's Supabase databases share a schema or a role pair (`SupabaseDatabases.assertApart`),
 * as an AWS deploy stops before `deploy core`.
 */
export class ValidateSupabaseBeforeApiBuildImpl implements ApiBeforeBuild.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute() {
        SupabaseDatabases.fromProjectConfig(
            await this.getProjectConfigService.execute()
        ).assertApart();
    }
}

export const ValidateSupabaseBeforeApiBuild = ApiBeforeBuild.createImplementation({
    implementation: ValidateSupabaseBeforeApiBuildImpl,
    dependencies: [GetProjectConfigService]
});
