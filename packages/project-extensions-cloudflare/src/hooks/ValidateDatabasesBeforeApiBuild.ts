import { ApiBeforeBuild } from "@webiny/project/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { ApiObjectCount } from "~/databases/index.js";
import { CloudflareDatabases } from "~/databases/index.js";

class ValidateDatabasesBeforeApiBuildImpl implements ApiBeforeBuild.Interface {
    constructor(private readonly getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute(): Promise<void> {
        const projectConfig = await this.getProjectConfigService.execute();
        const databases = CloudflareDatabases.fromProjectConfig(projectConfig);
        const objects = ApiObjectCount.fromEnv(process.env);

        databases.assertPoolsFit(objects);
        // Throws when the region isn't known.
        databases.getRegion();
    }
}

export const ValidateDatabasesBeforeApiBuild = ApiBeforeBuild.createImplementation({
    implementation: ValidateDatabasesBeforeApiBuildImpl,
    dependencies: [GetProjectConfigService]
});
