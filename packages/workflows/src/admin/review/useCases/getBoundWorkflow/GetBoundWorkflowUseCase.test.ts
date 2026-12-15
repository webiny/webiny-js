// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ReviewGateway } from "~/admin/review/gateway/abstractions.js";
import { ReviewRepository as RepositoryAbstraction } from "~/admin/review/repository/abstractions.js";
import { ReviewRepository } from "~/admin/review/repository/ReviewRepository.js";
import { createWorkflowDto } from "~/admin/review/testing/createWorkflowDto.js";
import { createFakeReviewGateway } from "~/admin/review/testing/fakeReviewGateway.js";
import type { FakeReviewGateway } from "~/admin/review/testing/fakeReviewGateway.js";
import { GetBoundWorkflowUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetBoundWorkflowUseCase } from "./GetBoundWorkflowUseCase.js";

describe("GetBoundWorkflowUseCase", () => {
    let gateway: FakeReviewGateway;
    let repository: RepositoryAbstraction.Interface;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeReviewGateway();
        const container = new Container();
        container.registerInstance(ReviewGateway, gateway);
        container.register(ReviewRepository).inSingletonScope();
        container.register(GetBoundWorkflowUseCase);
        repository = container.resolve(RepositoryAbstraction);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("returns the mapped workflow that binds the namespace (R351)", async () => {
        const article = createWorkflowDto("workflow-1", ["cms.article"]);
        const author = createWorkflowDto("workflow-2", ["cms.author"]);
        gateway.listWorkflows.mockResolvedValue([article, author]);

        const workflow = await useCase.execute({ namespace: "cms.author" });

        expect(workflow.value).toEqual({
            id: "workflow-2",
            name: "Workflow workflow-2",
            namespaces: ["cms.author"],
            steps: [
                {
                    id: "step-1",
                    title: "Editorial check",
                    color: "#2f80ed",
                    description: null,
                    type: "review",
                    typeTitle: null,
                    allowManualPick: true,
                    assignedAutomatically: false,
                    candidateTeamNames: []
                }
            ]
        });
    });

    it("finds a workflow that binds several namespaces by any of them", async () => {
        const shared = createWorkflowDto("workflow-1", ["cms.article", "cms.author"]);
        gateway.listWorkflows.mockResolvedValue([shared]);

        const workflow = await useCase.execute({ namespace: "cms.author" });

        expect(workflow.value.id).toBe("workflow-1");
    });

    it("fails with WorkflowNotFound when no workflow binds the namespace", async () => {
        const article = createWorkflowDto("workflow-1", ["cms.article"]);
        gateway.listWorkflows.mockResolvedValue([article]);

        const result = await useCase.execute({ namespace: "cms.page" });

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Workflows/Review/WorkflowNotFound")).toBe(true);
        expect(result.error.data).toEqual({ model: "cms.page" });
    });

    it("reads the cached list of the app: several namespaces, one request", async () => {
        const article = createWorkflowDto("workflow-1", ["cms.article"]);
        gateway.listWorkflows.mockResolvedValue([article]);

        const first = await useCase.execute({ namespace: "cms.article" });
        const second = await useCase.execute({ namespace: "cms.author" });

        expect(first.value.id).toBe("workflow-1");
        expect(second.isFail()).toBe(true);
        expect(gateway.listWorkflows).toHaveBeenCalledTimes(1);
        expect(gateway.listWorkflows).toHaveBeenCalledWith("cms");
    });

    it("fails for a namespace that lost its workflow after the app's list was cleared", async () => {
        const article = createWorkflowDto("workflow-1", ["cms.article"]);
        gateway.listWorkflows.mockResolvedValueOnce([article]);
        gateway.listWorkflows.mockResolvedValueOnce([]);

        await useCase.execute({ namespace: "cms.article" });
        repository.invalidateWorkflows("cms");

        const result = await useCase.execute({ namespace: "cms.article" });

        expect(result.error.is("Workflows/Review/WorkflowNotFound")).toBe(true);
    });

    it("returns the gateway's error as the failed Result, with the API's code and data", async () => {
        const error = new GatewayError({
            code: "Workflows/Workflow/NotAuthorized",
            message: "Refused.",
            data: { action: "read" }
        });
        gateway.listWorkflows.mockRejectedValue(error);

        const result = await useCase.execute({ namespace: "cms.author" });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBe(error);
        expect(result.error.is("Workflows/Workflow/NotAuthorized")).toBe(true);
        expect(result.error.data).toEqual({ action: "read" });
    });
});
