import { createFeature } from "@webiny/feature/admin";
import { PublishingOverridesGateway } from "../gateway/PublishingOverridesGateway.js";
import { PublishingOverridesRepository } from "./PublishingOverridesRepository.js";
import { ResetPublishingOverridesOnSettingsSaveDecorator } from "./ResetPublishingOverridesOnSettingsSaveDecorator.js";

/*
 * The publishing overrides gateway and repository, both singletons: the caller's rows load once
 * per admin, and reload after a settings save. Registered by `WorkflowsAdminApp`; no `resolve`.
 */
export const PublishingOverridesRepositoryFeature = createFeature({
    name: "Workflows/PublishingOverridesRepository",
    register(container) {
        container.register(PublishingOverridesGateway).inSingletonScope();
        container.register(PublishingOverridesRepository).inSingletonScope();
        container.registerDecorator(ResetPublishingOverridesOnSettingsSaveDecorator);
    }
});
