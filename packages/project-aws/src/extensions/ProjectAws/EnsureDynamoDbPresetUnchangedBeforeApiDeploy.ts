import { ApiBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import { DefaultStorage } from "~/pulumi/apps/extensions/DefaultStorage.js";
import { EnsureDynamoDbPresetUnchangedImpl } from "./EnsureDynamoDbPresetUnchanged.js";

/**
 * The core step's check, before `deploy api`: deploying the API on its own runs no core step, and
 * would otherwise put an API for one preset on a core deployed with the other.
 *
 * It also refuses a config that declares no main storage: `EnsureMainStorageDeclared` runs only on a
 * core deploy, and without a declared storage there is no preset to compare.
 *
 * A subclass, not the same class: the DI container keeps a class's abstraction on the class itself.
 */
class EnsureDynamoDbPresetUnchangedBeforeApiDeployImpl
    extends EnsureDynamoDbPresetUnchangedImpl
    implements ApiBeforeDeploy.Interface
{
    protected override getConfigured(
        projectConfig: IProjectConfigModel,
        deployed: DefaultStorage
    ): DefaultStorage {
        return DefaultStorage.fromProjectConfig(projectConfig, deployed);
    }
}

export const EnsureDynamoDbPresetUnchangedBeforeApiDeploy = ApiBeforeDeploy.createImplementation({
    implementation: EnsureDynamoDbPresetUnchangedBeforeApiDeployImpl,
    dependencies: [CoreStackOutputService, GetProjectConfigService]
});
