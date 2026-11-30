import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { GetWorkflowSettingsUseCase } from "~/features/settings/GetWorkflowSettings/abstractions.js";
import { GetMyPublishingOverridesUseCase as UseCase } from "./abstractions.js";

class GetMyPublishingOverridesUseCaseImpl implements UseCase.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private getSettings: GetWorkflowSettingsUseCase.Interface
    ) {}

    async execute(): UseCase.Return {
        const identity = this.identityContext.getIdentity();
        if (identity.isAnonymous() || identity.type !== "admin") {
            return Result.ok([]);
        }
        const settings = await this.getSettings.execute();
        if (settings.isFail()) {
            return Result.fail(settings.error);
        }
        return Result.ok(
            settings.value.publishingOverrides.filter(override => override.userId === identity.id)
        );
    }
}

export const GetMyPublishingOverridesUseCase = UseCase.createImplementation({
    implementation: GetMyPublishingOverridesUseCaseImpl,
    dependencies: [IdentityContext, GetWorkflowSettingsUseCase]
});
