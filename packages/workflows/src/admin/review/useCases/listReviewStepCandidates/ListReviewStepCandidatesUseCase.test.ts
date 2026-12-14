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
import { ListReviewStepCandidatesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListReviewStepCandidatesUseCase } from "./ListReviewStepCandidatesUseCase.js";

const params: UseCaseAbstraction.Params = {
    namespace: "wb.page",
    reviewId: "review-1",
    stepId: "step-1"
};

describe("ListReviewStepCandidatesUseCase", () => {
    let gateway: FakeReviewGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeReviewGateway();
        const container = new Container();
        container.registerInstance(ReviewGateway, gateway);
        container.register(ReviewRepository).inSingletonScope();
        container.register(ListReviewStepCandidatesUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("passes the params with the namespace and maps the candidates", async () => {
        gateway.listReviewStepCandidates.mockResolvedValue([
            {
                id: "user-1",
                displayName: "Ada",
                teams: [],
                excluded: false,
                excludedReason: null
            }
        ]);

        const result = await useCase.execute(params);

        expect(gateway.listReviewStepCandidates).toHaveBeenCalledWith(params);
        expect(result.value).toEqual([
            {
                id: "user-1",
                displayName: "Ada",
                teamNames: [],
                excluded: false,
                excludedReason: null
            }
        ]);
    });

    it("returns the gateway's error as the failed Result, with the API's code and data", async () => {
        const error = new GatewayError({
            code: "Workflows/Review/NotFound",
            message: "Refused.",
            data: { id: "review-1" }
        });
        gateway.listReviewStepCandidates.mockRejectedValue(error);

        const result = await useCase.execute(params);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBe(error);
        expect(result.error.is("Workflows/Review/NotFound")).toBe(true);
        expect(result.error.data).toEqual({ id: "review-1" });
    });
});
