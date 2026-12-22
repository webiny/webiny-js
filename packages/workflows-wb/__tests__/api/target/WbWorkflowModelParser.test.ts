import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { WorkflowModelParserService } from "@webiny/workflows/api/features/model/WorkflowModelParserService/index.js";
import { PAGE_MODEL_ID } from "@webiny/api-website-builder/domain/page/page.model.js";
import { createContextHandler } from "~tests/api/__helpers/handler.js";

let parser: WorkflowModelParserService.Interface;

beforeEach(async () => {
    const { container } = await createContextHandler().context();
    parser = container.resolve(WorkflowModelParserService);
});

describe("WbWorkflowModelParser", () => {
    it("parses wb.page into the wb app and the page model's id", () => {
        expect(parser.parse("wb.page")).toEqual({ app: "wb", modelId: PAGE_MODEL_ID });
    });

    it("parses no other Website Builder model", () => {
        expect(parser.parse("wb.block")).toBeNull();
        expect(parser.parse("wb.")).toBeNull();
    });
});
