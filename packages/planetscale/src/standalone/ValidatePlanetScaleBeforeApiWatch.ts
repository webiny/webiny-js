import { ApiBeforeWatch, GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { PlanetScaleDatabases } from "~/infra/PlanetScaleDatabases.js";

/**
 * In a standalone project, stops `webiny-standalone watch api` before the server starts when the
 * project's databases can't run together (`PlanetScaleDatabases.assertStandalone`), as an AWS deploy stops
 * before `deploy core`.
 */
export class ValidatePlanetScaleBeforeApiWatchImpl implements ApiBeforeWatch.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute() {
        const projectConfig = await this.getProjectConfigService.execute();
        PlanetScaleDatabases.fromProjectConfig(projectConfig).assertStandalone();
    }
}

export const ValidatePlanetScaleBeforeApiWatch = ApiBeforeWatch.createImplementation({
    implementation: ValidatePlanetScaleBeforeApiWatchImpl,
    dependencies: [GetProjectConfigService]
});
