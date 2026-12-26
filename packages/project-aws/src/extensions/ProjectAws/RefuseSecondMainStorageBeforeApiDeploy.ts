import { ApiBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { RefuseSecondMainStorageImpl } from "./RefuseSecondMainStorage.js";

/**
 * The core step's check, before `deploy api`: deploying the API on its own runs no core step.
 *
 * A subclass, not the same class: the DI container keeps a class's abstraction on the class itself.
 */
class RefuseSecondMainStorageBeforeApiDeployImpl
    extends RefuseSecondMainStorageImpl
    implements ApiBeforeDeploy.Interface {}

export const RefuseSecondMainStorageBeforeApiDeploy = ApiBeforeDeploy.createImplementation({
    implementation: RefuseSecondMainStorageBeforeApiDeployImpl,
    dependencies: [GetProjectConfigService]
});
