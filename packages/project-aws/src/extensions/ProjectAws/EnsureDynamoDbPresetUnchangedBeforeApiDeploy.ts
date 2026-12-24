import { ApiBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { EnsureDynamoDbPresetUnchangedImpl } from "./EnsureDynamoDbPresetUnchanged.js";

/**
 * The core step's check, before `deploy api`: deploying the API on its own runs no core step.
 *
 * A subclass, not the same class: the DI container keeps a class's abstraction on the class itself.
 */
class EnsureDynamoDbPresetUnchangedBeforeApiDeployImpl
    extends EnsureDynamoDbPresetUnchangedImpl
    implements ApiBeforeDeploy.Interface {}

export const EnsureDynamoDbPresetUnchangedBeforeApiDeploy = ApiBeforeDeploy.createImplementation({
    implementation: EnsureDynamoDbPresetUnchangedBeforeApiDeployImpl,
    dependencies: [CoreStackOutputService, GetProjectConfigService]
});
