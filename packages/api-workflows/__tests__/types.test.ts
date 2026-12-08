import { describe } from "vitest";
import { expect } from "vitest";
import { expectTypeOf } from "vitest";
import { it } from "vitest";
import type { ICmsEntrySystem } from "@webiny/api-headless-cms/types/types.js";
import type { ReviewSystemWorkflow } from "~/domain/review/types.js";
// Consumers see the augmentation through the package entry point, which re-exports `types.ts`.
import type { IWorkflowsSecurityPermission } from "~/index.js";

describe("ICmsEntrySystem augmentation", () => {
    it("types system.workflow as the review's system value", () => {
        expectTypeOf<ICmsEntrySystem["workflow"]>().toEqualTypeOf<
            ReviewSystemWorkflow | null | undefined
        >();
        expectTypeOf<IWorkflowsSecurityPermission["editor"]>().toEqualTypeOf<boolean | undefined>();
        expectTypeOf<IWorkflowsSecurityPermission["reassign"]>().toEqualTypeOf<
            boolean | undefined
        >();

        const system: ICmsEntrySystem = {
            workflow: {
                workflowId: "workflow-1",
                reviewState: "inProgress",
                stepId: "legal",
                stepName: "Legal review",
                stepState: "awaiting"
            }
        };

        expect(system.workflow?.stepState).toBe("awaiting");
    });
});
