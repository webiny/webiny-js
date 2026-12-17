import { Result } from "@webiny/feature/api";
import type { GetWorkflowSettingsUseCase } from "~/api/features/settings/GetWorkflowSettings/index.js";
import type { WorkflowExclusion } from "~/api/domain/settings/types.js";
import { WorkflowSettingsPersistenceError } from "~/api/domain/settings/errors.js";

export class FakeWorkflowSettings implements GetWorkflowSettingsUseCase.Interface {
    public exclusions: WorkflowExclusion[] = [];
    public readonly inputs: GetWorkflowSettingsUseCase.Input[] = [];
    public failuresLeft = 0;

    public async execute(
        input: GetWorkflowSettingsUseCase.Input = {}
    ): GetWorkflowSettingsUseCase.Return {
        this.inputs.push({ ...input });
        if (this.failuresLeft > 0) {
            this.failuresLeft -= 1;
            return Result.fail(
                new WorkflowSettingsPersistenceError(new Error("Storage is not available."))
            );
        }
        return Result.ok({ exclusions: structuredClone(this.exclusions) });
    }
}
