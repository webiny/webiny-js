import { Result } from "@webiny/feature/api";
import { WorkflowSettingsRepository } from "~/domain/settings/abstractions/WorkflowSettingsRepository.js";
import { WorkflowSettingsValidator } from "~/domain/settings/WorkflowSettingsValidator.js";
import { SaveWorkflowSettingsUseCase as UseCase } from "./abstractions.js";

class SaveWorkflowSettingsUseCaseImpl implements UseCase.Interface {
    constructor(private repository: WorkflowSettingsRepository.Interface) {}

    async execute(input: UseCase.Input): UseCase.Return {
        // Stored data, expired exclusions included: a save of one list must not drop the other.
        const stored = await this.repository.get();
        if (stored.isFail()) {
            return Result.fail(stored.error);
        }
        const validation = WorkflowSettingsValidator.validate({
            exclusions: input.exclusions ?? stored.value.exclusions,
            publishingOverrides: input.publishingOverrides ?? stored.value.publishingOverrides
        });
        if (validation.isFail()) {
            return Result.fail(validation.error);
        }
        return this.repository.save(validation.value);
    }
}

export const SaveWorkflowSettingsUseCase = UseCase.createImplementation({
    implementation: SaveWorkflowSettingsUseCaseImpl,
    dependencies: [WorkflowSettingsRepository]
});
