import { ApiBeforeBuild, GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { PlanetScaleDatabases } from "~/infra/PlanetScaleDatabases.js";

/**
 * In a standalone project, stops `webiny-standalone build api` (and so the build `serve` runs) when
 * the project's PlanetScale databases share a schema or a role pair
 * (`PlanetScaleDatabases.assertApart`), as an AWS deploy stops before `deploy core`. In a Cloudflare
 * project, the same before its API is built.
 */
export class ValidatePlanetScaleBeforeApiBuildImpl implements ApiBeforeBuild.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute() {
        const projectConfig = await this.getProjectConfigService.execute();
        PlanetScaleDatabases.fromProjectConfig(projectConfig).assertApart();
    }
}

export const ValidatePlanetScaleBeforeApiBuild = ApiBeforeBuild.createImplementation({
    implementation: ValidatePlanetScaleBeforeApiBuildImpl,
    dependencies: [GetProjectConfigService]
});
