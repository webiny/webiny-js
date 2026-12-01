import { Result } from "@webiny/feature/api";
import { GetWorkflowSettingsUseCase } from "~/features/settings/GetWorkflowSettings/abstractions.js";
import { matchesPublishingOverride } from "~/domain/settings/matchesPublishingOverride.js";
import { PublishingOverridePolicy as Abstraction } from "./abstractions.js";

class PublishingOverridePolicyImpl implements Abstraction.Interface {
    constructor(private getSettings: GetWorkflowSettingsUseCase.Interface) {}

    async canForcePublish(params: Abstraction.Params): Abstraction.Return {
        const settings = await this.getSettings.execute();
        if (settings.isFail()) {
            return Result.fail(settings.error);
        }
        const allowed = settings.value.publishingOverrides
            .filter(override => override.userId === params.userId)
            .some(override => matchesPublishingOverride(override, params.namespace));
        return Result.ok(allowed);
    }
}

export const PublishingOverridePolicy = Abstraction.createImplementation({
    implementation: PublishingOverridePolicyImpl,
    dependencies: [GetWorkflowSettingsUseCase]
});
