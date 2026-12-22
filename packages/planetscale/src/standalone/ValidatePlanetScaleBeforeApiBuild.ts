import { ApiBeforeBuild, GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { PlanetScaleDatabases } from "~/infra/PlanetScaleDatabases.js";

/**
 * In a standalone project, stops `webiny-standalone build api` (and so the build `serve` runs) when
 * the project's databases can't run together (`PlanetScaleDatabases.assertStandalone`), as an AWS deploy stops
 * before `deploy core`.
 */
export class ValidatePlanetScaleBeforeApiBuildImpl implements ApiBeforeBuild.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute() {
        const projectConfig = await this.getProjectConfigService.execute();
        PlanetScaleDatabases.fromProjectConfig(projectConfig).assertStandalone();
    }
}

export const ValidatePlanetScaleBeforeApiBuild = ApiBeforeBuild.createImplementation({
    implementation: ValidatePlanetScaleBeforeApiBuildImpl,
    dependencies: [GetProjectConfigService]
});
