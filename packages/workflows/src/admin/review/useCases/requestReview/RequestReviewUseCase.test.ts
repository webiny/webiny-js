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
import { createReviewDto } from "~/admin/review/testing/reviewFixtures.js";
import { RequestReviewUseCase as UseCaseAbstraction } from "./abstractions.js";
import { RequestReviewUseCase } from "./RequestReviewUseCase.js";

const params: UseCaseAbstraction.Params = {
    target: { namespace: "cms.article", targetRevisionId: "entry-1#0001" },
    picks: [{ stepId: "step-1", userId: "user-9" }]
};

describe("RequestReviewUseCase", () => {
    let gateway: FakeReviewGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeReviewGateway();
        const container = new Container();
        container.registerInstance(ReviewGateway, gateway);
        container.register(ReviewRepository).inSingletonScope();
        container.register(RequestReviewUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("starts a review of the target with the picks and maps the review", async () => {
        const dto = createReviewDto({ id: "review-5" });
        gateway.requestReview.mockResolvedValue(dto);

        const result = await useCase.execute(params);

        expect(gateway.requestReview).toHaveBeenCalledTimes(1);
        expect(gateway.requestReview).toHaveBeenCalledWith(params);
        expect(result.value.id).toBe("review-5");
        expect(result.value.namespace).toBe("cms.article");
    });

    it("returns the gateway's error as the failed Result, with the API's code and data", async () => {
        const error = new GatewayError({
            code: "Workflows/Review/AlreadyActive",
            message: "Refused.",
            data: { reviewId: "review-1", targetRevisionId: "entry-1#0001" }
        });
        gateway.requestReview.mockRejectedValue(error);

        const result = await useCase.execute(params);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBe(error);
        expect(result.error.is("Workflows/Review/AlreadyActive")).toBe(true);
        expect(result.error.data).toEqual({
            reviewId: "review-1",
            targetRevisionId: "entry-1#0001"
        });
    });
});
