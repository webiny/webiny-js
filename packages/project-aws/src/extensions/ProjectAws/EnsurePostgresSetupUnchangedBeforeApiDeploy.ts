import { ApiBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { EnsurePostgresSetupUnchangedImpl } from "./EnsurePostgresSetupUnchanged.js";

/**
 * The core step's check, before `deploy api`: deploying the API on its own runs no core step.
 *
 * A subclass, not the same class: the DI container keeps a class's abstraction on the class itself.
 */
class EnsurePostgresSetupUnchangedBeforeApiDeployImpl
    extends EnsurePostgresSetupUnchangedImpl
    implements ApiBeforeDeploy.Interface {}

export const EnsurePostgresSetupUnchangedBeforeApiDeploy = ApiBeforeDeploy.createImplementation({
    implementation: EnsurePostgresSetupUnchangedBeforeApiDeployImpl,
    dependencies: [CoreStackOutputService, GetProjectConfigService]
});
