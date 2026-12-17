import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { WorkflowModelParser } from "@webiny/workflows/api/features/model/WorkflowModelParser/index.js";
import { createTestContext } from "~tests/api/__helpers/testContext.js";

let parser: WorkflowModelParser.Interface;

beforeEach(async () => {
    const context = await createTestContext({ withWorkflow: false });
    parser = context.container
        .resolveAll(WorkflowModelParser)
        .find(item => item.parse("cms.article") !== null)!;
});

describe("CmsWorkflowModelParser", () => {
    it("parses a cms.<modelId> model into the cms app and the model id", () => {
        expect(parser.parse("cms.article")).toEqual({ app: "cms", modelId: "article" });
        expect(parser.parse("cms.blog-post_2")).toEqual({ app: "cms", modelId: "blog-post_2" });
    });

    it("parses no other model", () => {
        expect(parser.parse("cms.")).toBeNull();
        expect(parser.parse("cms.blog.post")).toBeNull();
        expect(parser.parse("wb.page")).toBeNull();
        expect(parser.parse("article")).toBeNull();
    });
});
