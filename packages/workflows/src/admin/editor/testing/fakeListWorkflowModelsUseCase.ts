import type { Mock } from "vitest";
import type { ListWorkflowModelsUseCase } from "~/admin/editor/useCases/listWorkflowModels/abstractions.js";

export interface FakeListWorkflowModelsUseCase extends ListWorkflowModelsUseCase.Interface {
    execute: Mock<ListWorkflowModelsUseCase.Interface["execute"]>;
}
