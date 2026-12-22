import { vi } from "vitest";
import { Result } from "@webiny/feature/admin";
import type { Mock } from "vitest";
import type { ListWorkflowUsersUseCase } from "~/admin/config/useCases/listWorkflowUsers/abstractions.js";
import type { WorkflowUserList } from "~/admin/editor/domain/types.js";

export interface FakeListWorkflowUsersUseCase extends ListWorkflowUsersUseCase.Interface {
    execute: Mock<ListWorkflowUsersUseCase.Interface["execute"]>;
}

export const createFakeListWorkflowUsersUseCase = (): FakeListWorkflowUsersUseCase => {
    const nobody: WorkflowUserList = { users: [], missingIds: [] };
    return { execute: vi.fn().mockResolvedValue(Result.ok(nobody)) };
};
