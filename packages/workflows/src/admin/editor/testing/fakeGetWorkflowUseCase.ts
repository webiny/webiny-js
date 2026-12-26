import type { Mock } from "vitest";
import type { GetWorkflowUseCase } from "~/admin/editor/useCases/getWorkflow/abstractions.js";

export interface FakeGetWorkflowUseCase extends GetWorkflowUseCase.Interface {
    execute: Mock<GetWorkflowUseCase.Interface["execute"]>;
}
