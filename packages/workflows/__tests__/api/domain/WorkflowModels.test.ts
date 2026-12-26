import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { WorkflowModels } from "~/api/domain/workflow/WorkflowModels.js";
import { createWorkflowValues } from "~tests/api/__helpers/fixtures.js";

const isCms = (model: string): boolean => model.startsWith("cms.");

describe("WorkflowModels", () => {
    it("accepts only workflows whose every model is the app's", () => {
        const both = WorkflowModels.from(["cms.article", "cms.author"]);
        const mixed = WorkflowModels.from(["cms.article", "wb.page"]);
        const stored = WorkflowModels.from(createWorkflowValues().models);
        const other = WorkflowModels.from(createWorkflowValues({ models: ["wb.page"] }).models);
        const none = WorkflowModels.from(createWorkflowValues({ models: [] }).models);

        expect(both.belongTo(isCms)).toBe(true);
        expect(mixed.belongTo(isCms)).toBe(false);
        expect(stored.isAppWorkflow(isCms)).toBe(true);
        expect(other.isAppWorkflow(isCms)).toBe(false);
        expect(none.isAppWorkflow(isCms)).toBe(false);
    });
});
