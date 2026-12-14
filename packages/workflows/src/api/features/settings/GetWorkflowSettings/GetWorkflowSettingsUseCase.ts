import { Result } from "@webiny/feature/api";
import { WorkflowSettingsRepository } from "~/api/domain/settings/abstractions/WorkflowSettingsRepository.js";
import { ExclusionPeriod } from "~/shared/settings/ExclusionPeriod.js";
import { GetWorkflowSettingsUseCase as UseCase } from "./abstractions.js";

class GetWorkflowSettingsUseCaseImpl implements UseCase.Interface {
    constructor(private repository: WorkflowSettingsRepository.Interface) {}

    async execute(input: UseCase.Input = {}): UseCase.Return {
        const result = await this.repository.get();
        if (result.isFail()) {
            return Result.fail(result.error);
        }
        if (input.includeExpired) {
            return Result.ok(result.value);
        }
        const now = Date.now();
        const exclusions = result.value.exclusions.filter(exclusion => {
            return ExclusionPeriod.from(exclusion.endsOn).isActiveAt(now);
        });
        return Result.ok({ ...result.value, exclusions });
    }
}

export const GetWorkflowSettingsUseCase = UseCase.createImplementation({
    implementation: GetWorkflowSettingsUseCaseImpl,
    dependencies: [WorkflowSettingsRepository]
});
