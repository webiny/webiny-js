import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { WorkflowPersistenceError } from "~/domain/workflow/errors.js";

/**
 * Tells whether an app (`cms.<modelId>`, `wb.page`) has a workflow. This is a rule of the app,
 * not something the identity reads, so it answers for every identity, including those that may
 * not list workflows.
 */
export interface IHasWorkflowUseCase {
    execute(app: string): Promise<Result<boolean, WorkflowPersistenceError>>;
}

export const HasWorkflowUseCase = createAbstraction<IHasWorkflowUseCase>("HasWorkflowUseCase");

export namespace HasWorkflowUseCase {
    export type Interface = IHasWorkflowUseCase;
    export type Return = ReturnType<Interface["execute"]>;
}
