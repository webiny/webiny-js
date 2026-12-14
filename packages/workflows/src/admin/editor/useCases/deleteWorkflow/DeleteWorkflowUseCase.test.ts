// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { WorkflowEditorGateway } from "~/admin/editor/gateway/abstractions.js";
import { WorkflowEditorRepository } from "~/admin/editor/repository/WorkflowEditorRepository.js";
import { createEditorWorkflowDto } from "~/admin/editor/testing/editorFixtures.js";
import { createFakeEditorGateway } from "~/admin/editor/testing/fakeWorkflowEditorGateway.js";
import type { FakeWorkflowEditorGateway } from "~/admin/editor/testing/fakeWorkflowEditorGateway.js";
import { ReviewGateway } from "~/admin/review/gateway/abstractions.js";
import { ReviewRepository as ReviewRepositoryAbstraction } from "~/admin/review/repository/abstractions.js";
import { ReviewRepository } from "~/admin/review/repository/ReviewRepository.js";
import { createWorkflowDto } from "~/admin/review/testing/createWorkflowDto.js";
import { createBlockingReviewDto } from "~/admin/review/testing/reviewFixtures.js";
import { createFakeReviewGateway } from "~/admin/review/testing/fakeReviewGateway.js";
import type { FakeReviewGateway } from "~/admin/review/testing/fakeReviewGateway.js";
import { DeleteWorkflowUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeleteWorkflowUseCase } from "./DeleteWorkflowUseCase.js";

const params: UseCaseAbstraction.Params = { app: "cms", id: "workflow-1" };

describe("DeleteWorkflowUseCase", () => {
    let editorGateway: FakeWorkflowEditorGateway;
    let reviewGateway: FakeReviewGateway;
    let reviewRepository: ReviewRepositoryAbstraction.Interface;
    let useCase: UseCaseAbstraction.Interface;

    const primeBothLists = async (): Promise<void> => {
        await reviewRepository.listWorkflows("cms.article");
        await reviewRepository.listWorkflows("wb.page");
    };

    const listLoadsOf = (app: string): number => {
        return reviewGateway.listWorkflows.mock.calls.filter(call => call[0] === app).length;
    };

    beforeEach(() => {
        editorGateway = createFakeEditorGateway();
        reviewGateway = createFakeReviewGateway();
        const cmsWorkflow = createWorkflowDto("workflow-1", ["cms.article"]);
        reviewGateway.listWorkflows.mockResolvedValue([cmsWorkflow]);
        const container = new Container();
        container.registerInstance(WorkflowEditorGateway, editorGateway);
        container.registerInstance(ReviewGateway, reviewGateway);
        container.register(WorkflowEditorRepository).inSingletonScope();
        container.register(ReviewRepository).inSingletonScope();
        container.register(DeleteWorkflowUseCase);
        reviewRepository = container.resolve(ReviewRepositoryAbstraction);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("passes the app and the id and maps the deleted workflow", async () => {
        const dto = createEditorWorkflowDto();
        editorGateway.deleteWorkflow.mockResolvedValue(dto);

        const workflow = (await useCase.execute(params)).value;

        expect(editorGateway.deleteWorkflow).toHaveBeenCalledWith(params);
        expect(workflow.id).toBe("workflow-1");
    });

    it("clears the app's workflow list after a successful delete, and only that app's (R350)", async () => {
        const dto = createEditorWorkflowDto();
        editorGateway.deleteWorkflow.mockResolvedValue(dto);
        await primeBothLists();

        await useCase.execute(params);
        await primeBothLists();

        expect(listLoadsOf("cms")).toBe(2);
        expect(listLoadsOf("wb")).toBe(1);
    });

    it("clears the app's list when the workflow was already gone, and rethrows (R350)", async () => {
        const gone = new GatewayError({
            message: "Not found.",
            code: "Workflows/Workflow/NotFound",
            data: { id: "workflow-1" }
        });
        editorGateway.deleteWorkflow.mockRejectedValue(gone);
        await primeBothLists();

        const goneFailure = (await useCase.execute({ app: "wb", id: "workflow-1" })).error;
        expect(goneFailure).toBeInstanceOf(DomainError);
        expect((goneFailure as DomainError).reason).toBe(gone);
        await primeBothLists();

        expect(listLoadsOf("cms")).toBe(1);
        expect(listLoadsOf("wb")).toBe(2);
    });

    it("keeps the cache for a blocked delete and passes the error on as it is", async () => {
        const data = { count: 2, reviews: [createBlockingReviewDto()] };
        const blocked = new GatewayError({
            message: "The workflow has reviews in progress.",
            code: "Workflows/Workflow/HasActiveReviews",
            data
        });
        editorGateway.deleteWorkflow.mockRejectedValue(blocked);
        await primeBothLists();

        const blockedFailure = (await useCase.execute(params)).error;
        expect(blockedFailure).toBeInstanceOf(DomainError);
        expect((blockedFailure as DomainError).reason).toBe(blocked);
        await primeBothLists();

        expect(listLoadsOf("cms")).toBe(1);
    });

    it("keeps the cache after a transport failure", async () => {
        const transport = new GatewayError({ message: "Failed to fetch" });
        editorGateway.deleteWorkflow.mockRejectedValue(transport);
        await primeBothLists();

        const transportFailure = (await useCase.execute(params)).error;
        expect(transportFailure).toBeInstanceOf(DomainError);
        expect((transportFailure as DomainError).reason).toBe(transport);
        await primeBothLists();

        expect(listLoadsOf("cms")).toBe(1);
        expect(listLoadsOf("wb")).toBe(1);
    });
});
