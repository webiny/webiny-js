import { ApiBeforeWatch, GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { PlanetScaleDatabases } from "~/infra/PlanetScaleDatabases.js";

/**
 * In a standalone project, stops `webiny-standalone watch api` before the server starts when the
 * project's PlanetScale databases share a schema or a role pair
 * (`PlanetScaleDatabases.assertApart`), as an AWS deploy stops before `deploy core`. In a Cloudflare
 * project, the same before its API is watched.
 */
export class ValidatePlanetScaleBeforeApiWatchImpl implements ApiBeforeWatch.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute() {
        const projectConfig = await this.getProjectConfigService.execute();
        PlanetScaleDatabases.fromProjectConfig(projectConfig).assertApart();
    }
}

export const ValidatePlanetScaleBeforeApiWatch = ApiBeforeWatch.createImplementation({
    implementation: ValidatePlanetScaleBeforeApiWatchImpl,
    dependencies: [GetProjectConfigService]
});
