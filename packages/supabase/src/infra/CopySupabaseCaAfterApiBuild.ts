import fs from "fs";
import path from "path";
import { ApiAfterBuild, GetApp, UiService } from "@webiny/project/abstractions/index.js";
import { SUPABASE_CA_FILE, SUPABASE_CA_SOURCE } from "./supabaseCa.js";

/**
 * The api bundles whose functions connect to the database: `build` for the Lambda functions and
 * `build-web` for the Lambda web function. `build-web` exists only when the web function is on.
 */
const BUILD_FOLDERS = ["build", "build-web"];

/**
 * After `build api` with `<Infra.Core.Supabase />`: put Supabase's root CA into each bundle, so
 * every API function can verify the pooler's certificate (see `supabaseCa.ts`). knex and pg get in
 * with `ExternalPostgres` (`@webiny/project-aws`), as for any Postgres database.
 */
export class CopySupabaseCaAfterApiBuildImpl implements ApiAfterBuild.Interface {
    constructor(
        private getApp: GetApp.Interface,
        private ui: UiService.Interface
    ) {}

    async execute() {
        const graphqlFolder = this.getApp.execute("api").paths.workspaceFolder.join("graphql");

        for (const buildFolder of BUILD_FOLDERS) {
            const buildDir = graphqlFolder.join(buildFolder).toString();
            if (!fs.existsSync(buildDir)) {
                continue;
            }
            fs.copyFileSync(SUPABASE_CA_SOURCE, path.join(buildDir, SUPABASE_CA_FILE));
            this.ui.info("Copied the Supabase CA certificate into the API's %s.", buildFolder);
        }
    }
}

export const CopySupabaseCaAfterApiBuild = ApiAfterBuild.createImplementation({
    implementation: CopySupabaseCaAfterApiBuildImpl,
    dependencies: [GetApp, UiService]
});
