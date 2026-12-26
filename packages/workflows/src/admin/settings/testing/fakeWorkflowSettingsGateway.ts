import { vi } from "vitest";
import type { Mock } from "vitest";
import type { WorkflowSettingsGateway } from "~/admin/settings/gateway/abstractions.js";

export interface FakeWorkflowSettingsGateway extends WorkflowSettingsGateway.Interface {
    getSettings: Mock<WorkflowSettingsGateway.Interface["getSettings"]>;
    updateSettings: Mock<WorkflowSettingsGateway.Interface["updateSettings"]>;
}

export const createFakeWorkflowSettingsGateway = (): FakeWorkflowSettingsGateway => {
    return {
        getSettings: vi.fn(),
        updateSettings: vi.fn()
    };
};
