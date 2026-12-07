import { vi } from "vitest";
import { Result } from "@webiny/feature/admin";
import type { Mock } from "vitest";
import type { WorkflowSettings } from "~/settings/domain/types.js";
import type { WorkflowSettingsUpdate } from "~/settings/domain/types.js";
import type { UpdateWorkflowSettingsUseCase } from "~/settings/useCases/updateWorkflowSettings/abstractions.js";

export interface FakeUpdateWorkflowSettingsUseCase extends UpdateWorkflowSettingsUseCase.Interface {
    execute: Mock<UpdateWorkflowSettingsUseCase.Interface["execute"]>;
}

// The server returns the saved record (A108); the fake answers the list it was sent.
const echoSettings = (settings: WorkflowSettingsUpdate): UpdateWorkflowSettingsUseCase.Return => {
    const saved: WorkflowSettings = {
        exclusions: settings.exclusions ?? [],
        publishingOverrides: settings.publishingOverrides ?? []
    };
    return Promise.resolve(Result.ok(saved));
};

export const createFakeUpdateWorkflowSettingsUseCase = (): FakeUpdateWorkflowSettingsUseCase => {
    return { execute: vi.fn(echoSettings) };
};
