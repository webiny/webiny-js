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
import { createReviewWithFlagsDto } from "~/admin/review/testing/reviewFixtures.js";
import { GetReviewUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetReviewUseCase } from "./GetReviewUseCase.js";

describe("GetReviewUseCase", () => {
    let gateway: FakeReviewGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeReviewGateway();
        const container = new Container();
        container.registerInstance(ReviewGateway, gateway);
        container.register(ReviewRepository).inSingletonScope();
        container.register(GetReviewUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("passes the namespace and the id and maps the review with its flags", async () => {
        const review = createReviewDto({ id: "review-7" });
        const dto = createReviewWithFlagsDto({ review });
        gateway.getReview.mockResolvedValue(dto);

        const result = await useCase.execute({ namespace: "cms.article", reviewId: "review-7" });

        expect(gateway.getReview).toHaveBeenCalledWith({
            namespace: "cms.article",
            reviewId: "review-7"
        });
        expect(result.value.review.id).toBe("review-7");
        expect(result.value.flags.canStart).toBe(true);
    });

    it("returns the gateway's error as the failed Result, with the API's code and data", async () => {
        const error = new GatewayError({
            code: "Workflows/Review/NotFound",
            message: "Refused.",
            data: { id: "review-1" }
        });
        gateway.getReview.mockRejectedValue(error);

        const result = await useCase.execute({ namespace: "cms.article", reviewId: "review-7" });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBe(error);
        expect(result.error.is("Workflows/Review/NotFound")).toBe(true);
        expect(result.error.data).toEqual({ id: "review-1" });
    });
});
