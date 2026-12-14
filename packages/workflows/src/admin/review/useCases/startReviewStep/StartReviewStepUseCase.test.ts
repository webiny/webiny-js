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
import { StartReviewStepUseCase as UseCaseAbstraction } from "./abstractions.js";
import { StartReviewStepUseCase } from "./StartReviewStepUseCase.js";

const params: UseCaseAbstraction.Params = {
    namespace: "cms.article",
    reviewId: "review-1",
    stepId: "step-1"
};

describe("StartReviewStepUseCase", () => {
    let gateway: FakeReviewGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeReviewGateway();
        const container = new Container();
        container.registerInstance(ReviewGateway, gateway);
        container.register(ReviewRepository).inSingletonScope();
        container.register(StartReviewStepUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("starts the step and maps the review", async () => {
        const dto = createReviewDto({ id: "review-5" });
        gateway.startStep.mockResolvedValue(dto);

        const result = await useCase.execute(params);

        expect(gateway.startStep).toHaveBeenCalledTimes(1);
        expect(gateway.startStep).toHaveBeenCalledWith(params);
        expect(result.value.id).toBe("review-5");
        expect(result.value.namespace).toBe("cms.article");
    });

    it("returns the gateway's error as the failed Result, with the API's code and data", async () => {
        const error = new GatewayError({
            code: "Workflows/Review/AlreadyOwner",
            message: "Refused.",
            data: { reviewId: "review-1", stepId: "step-1" }
        });
        gateway.startStep.mockRejectedValue(error);

        const result = await useCase.execute(params);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBe(error);
        expect(result.error.is("Workflows/Review/AlreadyOwner")).toBe(true);
        expect(result.error.data).toEqual({ reviewId: "review-1", stepId: "step-1" });
    });
});
