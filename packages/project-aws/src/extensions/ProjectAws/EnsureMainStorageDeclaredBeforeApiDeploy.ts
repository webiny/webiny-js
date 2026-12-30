import { ApiBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { EnsureMainStorageDeclaredImpl } from "./EnsureMainStorageDeclared.js";

/**
 * The core step's check, before `deploy api`: deploying the API on its own runs no core step.
 *
 * A subclass, not the same class: the DI container keeps a class's abstraction on the class itself.
 */
class EnsureMainStorageDeclaredBeforeApiDeployImpl
    extends EnsureMainStorageDeclaredImpl
    implements ApiBeforeDeploy.Interface {}

export const EnsureMainStorageDeclaredBeforeApiDeploy = ApiBeforeDeploy.createImplementation({
    implementation: EnsureMainStorageDeclaredBeforeApiDeployImpl,
    dependencies: [CoreStackOutputService, GetProjectConfigService]
});
