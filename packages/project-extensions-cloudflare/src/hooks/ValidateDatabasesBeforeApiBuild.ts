import { GracefulError } from "@webiny/project";
import { ApiBeforeBuild } from "@webiny/project/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { ApiObjectCount } from "~/databases/index.js";
import { CloudflareDatabases } from "~/databases/index.js";

class ValidateDatabasesBeforeApiBuildImpl implements ApiBeforeBuild.Interface {
    constructor(private readonly getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute(): Promise<void> {
        const projectConfig = await this.getProjectConfigService.execute();
        const databases = CloudflareDatabases.fromProjectConfig(projectConfig);
        const objects = this.readObjectCount();

        databases.assertPoolsFit(objects);
        databases.assertTenantStoragesFit();
        // Throws when the region isn't known.
        databases.getRegion();
    }

    private readObjectCount(): ApiObjectCount {
        try {
            return ApiObjectCount.fromEnv(process.env);
        } catch (error) {
            throw GracefulError.from(error, error.message);
        }
    }
}

export const ValidateDatabasesBeforeApiBuild = ApiBeforeBuild.createImplementation({
    implementation: ValidateDatabasesBeforeApiBuildImpl,
    dependencies: [GetProjectConfigService]
});
