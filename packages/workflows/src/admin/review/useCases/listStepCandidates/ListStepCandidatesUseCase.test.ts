// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ReviewGateway } from "~/admin/review/gateway/abstractions.js";
import { ReviewRepository } from "~/admin/review/repository/ReviewRepository.js";
import { createFakeReviewGateway } from "~/admin/review/testing/fakeReviewGateway.js";
import type { FakeReviewGateway } from "~/admin/review/testing/fakeReviewGateway.js";
import { ListStepCandidatesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListStepCandidatesUseCase } from "./ListStepCandidatesUseCase.js";

const params: UseCaseAbstraction.Params = {
    workflowId: "workflow-1",
    stepId: "step-1",
    target: { namespace: "cms.article", targetRevisionId: "entry-1#0001" }
};

describe("ListStepCandidatesUseCase", () => {
    let gateway: FakeReviewGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeReviewGateway();
        const container = new Container();
        container.registerInstance(ReviewGateway, gateway);
        container.register(ReviewRepository).inSingletonScope();
        container.register(ListStepCandidatesUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("passes the params and maps the candidates", async () => {
        gateway.listStepCandidates.mockResolvedValue([
            {
                id: "user-1",
                displayName: "Ada",
                teams: [],
                excluded: false,
                excludedReason: null
            },
            {
                id: "user-2",
                displayName: "Grace",
                teams: [],
                excluded: true,
                excludedReason: "On leave."
            }
        ]);

        const result = await useCase.execute(params);

        expect(gateway.listStepCandidates).toHaveBeenCalledWith(params);
        expect(result.value).toEqual([
            {
                id: "user-1",
                displayName: "Ada",
                teamNames: [],
                excluded: false,
                excludedReason: null
            },
            {
                id: "user-2",
                displayName: "Grace",
                teamNames: [],
                excluded: true,
                excludedReason: "On leave."
            }
        ]);
    });

    it("returns the gateway's error as the failed Result, with the API's code and data", async () => {
        const error = new GatewayError({
            code: "Workflows/Workflow/NotAuthorized",
            message: "Refused.",
            data: { action: "read" }
        });
        gateway.listStepCandidates.mockRejectedValue(error);

        const result = await useCase.execute(params);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBe(error);
        expect(result.error.is("Workflows/Workflow/NotAuthorized")).toBe(true);
        expect(result.error.data).toEqual({ action: "read" });
    });
});
