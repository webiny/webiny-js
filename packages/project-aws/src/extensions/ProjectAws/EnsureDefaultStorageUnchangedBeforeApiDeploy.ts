import { ApiBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { EnsureDefaultStorageUnchangedImpl } from "./EnsureDefaultStorageUnchanged.js";

/**
 * The core step's check, before `deploy api`: deploying the API on its own runs no core step.
 *
 * A subclass, not the same class: the DI container keeps a class's abstraction on the class itself.
 */
class EnsureDefaultStorageUnchangedBeforeApiDeployImpl
    extends EnsureDefaultStorageUnchangedImpl
    implements ApiBeforeDeploy.Interface {}

export const EnsureDefaultStorageUnchangedBeforeApiDeploy = ApiBeforeDeploy.createImplementation({
    implementation: EnsureDefaultStorageUnchangedBeforeApiDeployImpl,
    dependencies: [CoreStackOutputService, GetProjectConfigService]
});
