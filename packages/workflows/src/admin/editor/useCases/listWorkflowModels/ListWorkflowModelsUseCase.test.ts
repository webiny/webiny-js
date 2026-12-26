// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { WorkflowEditorGateway } from "~/admin/editor/gateway/abstractions.js";
import { WorkflowEditorRepository } from "~/admin/editor/repository/WorkflowEditorRepository.js";
import { createWorkflowModelPageDto } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowModelRowDto } from "~/admin/editor/testing/editorFixtures.js";
import { createFakeEditorGateway } from "~/admin/editor/testing/fakeWorkflowEditorGateway.js";
import type { FakeWorkflowEditorGateway } from "~/admin/editor/testing/fakeWorkflowEditorGateway.js";
import { ListWorkflowModelsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListWorkflowModelsUseCase } from "./ListWorkflowModelsUseCase.js";

const params: UseCaseAbstraction.Params = {
    app: "cms",
    search: "art",
    hasWorkflow: null,
    limit: 20,
    after: "cursor-1"
};

const createUseCase = (gateway: FakeWorkflowEditorGateway): UseCaseAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(WorkflowEditorGateway, gateway);
    container.register(WorkflowEditorRepository).inSingletonScope();
    container.register(ListWorkflowModelsUseCase);
    return container.resolve(UseCaseAbstraction);
};

describe("ListWorkflowModelsUseCase", () => {
    it("passes the params with the app untouched and maps the rows with the page meta", async () => {
        const gateway = createFakeEditorGateway();
        const articleRow = createWorkflowModelRowDto();
        const authorRow = createWorkflowModelRowDto({
            model: "cms.author",
            modelId: "author",
            name: "Author",
            workflow: null
        });
        const pageDto = createWorkflowModelPageDto({
            rows: [articleRow, authorRow],
            meta: { cursor: "cursor-2", hasMoreItems: true }
        });
        gateway.listModels.mockResolvedValue(pageDto);
        const useCase = createUseCase(gateway);

        const page = (await useCase.execute(params)).value;

        expect(gateway.listModels).toHaveBeenCalledTimes(1);
        expect(gateway.listModels.mock.calls[0][0]).toBe(params);
        expect(page.cursor).toBe("cursor-2");
        expect(page.hasMoreItems).toBe(true);
        expect(page.rows.map(row => row.model)).toEqual(["cms.article", "cms.author"]);
        expect(page.rows[1].workflow).toBeNull();
    });

    it("wraps the gateway's error in a DomainError", async () => {
        const gateway = createFakeEditorGateway();
        const failure = new GatewayError({
            message: "Not allowed.",
            code: "Workflows/Workflow/NotAuthorized",
            data: null
        });
        gateway.listModels.mockRejectedValue(failure);
        const useCase = createUseCase(gateway);

        const failureFailure = (await useCase.execute(params)).error;
        expect(failureFailure).toBeInstanceOf(DomainError);
        expect((failureFailure as DomainError).reason).toBe(failure);
    });
});
