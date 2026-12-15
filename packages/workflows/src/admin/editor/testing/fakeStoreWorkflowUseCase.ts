import type { Mock } from "vitest";
import type { StoreWorkflowUseCase } from "~/admin/editor/useCases/storeWorkflow/abstractions.js";

export interface FakeStoreWorkflowUseCase extends StoreWorkflowUseCase.Interface {
    execute: Mock<StoreWorkflowUseCase.Interface["execute"]>;
}
