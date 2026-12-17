import { ApiBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { ValidatePlanetScaleBeforeCoreDeployImpl } from "./ValidatePlanetScaleBeforeCoreDeploy.js";

/**
 * The core step's checks, before `deploy api`: deploying the API on its own runs no core step, and
 * `PlanetScaleApiPulumi` would otherwise apply settings the core step refuses (e.g. a Supabase
 * database next to a PlanetScale one, whose schema-setup roles would overwrite each other) and fail
 * half-way.
 *
 * A subclass, not the same class: the DI container keeps a class's abstraction on the class itself.
 */
class ValidatePlanetScaleBeforeApiDeployImpl
    extends ValidatePlanetScaleBeforeCoreDeployImpl
    implements ApiBeforeDeploy.Interface {}

export const ValidatePlanetScaleBeforeApiDeploy = ApiBeforeDeploy.createImplementation({
    implementation: ValidatePlanetScaleBeforeApiDeployImpl,
    dependencies: [GetProjectConfigService]
});
