import type { Mock } from "vitest";
import type { DeleteWorkflowUseCase } from "~/admin/editor/useCases/deleteWorkflow/abstractions.js";

export interface FakeDeleteWorkflowUseCase extends DeleteWorkflowUseCase.Interface {
    execute: Mock<DeleteWorkflowUseCase.Interface["execute"]>;
}
