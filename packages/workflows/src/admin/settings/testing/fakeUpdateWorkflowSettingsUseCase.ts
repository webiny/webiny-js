import { vi } from "vitest";
import { Result } from "@webiny/feature/admin";
import type { Mock } from "vitest";
import type { WorkflowSettings } from "~/admin/settings/domain/types.js";
import type { WorkflowSettingsUpdate } from "~/admin/settings/domain/types.js";
import type { UpdateWorkflowSettingsUseCase } from "~/admin/settings/useCases/updateWorkflowSettings/abstractions.js";

export interface FakeUpdateWorkflowSettingsUseCase extends UpdateWorkflowSettingsUseCase.Interface {
    execute: Mock<UpdateWorkflowSettingsUseCase.Interface["execute"]>;
}

const echoSettings = (settings: WorkflowSettingsUpdate): UpdateWorkflowSettingsUseCase.Return => {
    const saved: WorkflowSettings = {
        exclusions: settings.exclusions ?? []
    };
    return Promise.resolve(Result.ok(saved));
};

export const createFakeUpdateWorkflowSettingsUseCase = (): FakeUpdateWorkflowSettingsUseCase => {
    return { execute: vi.fn(echoSettings) };
};
