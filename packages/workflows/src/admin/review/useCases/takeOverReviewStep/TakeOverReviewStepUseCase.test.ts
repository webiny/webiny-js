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
import { TakeOverReviewStepUseCase as UseCaseAbstraction } from "./abstractions.js";
import { TakeOverReviewStepUseCase } from "./TakeOverReviewStepUseCase.js";

const params: UseCaseAbstraction.Params = {
    namespace: "cms.article",
    reviewId: "review-1",
    stepId: "step-1",
    notifyPreviousOwner: true
};

describe("TakeOverReviewStepUseCase", () => {
    let gateway: FakeReviewGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeReviewGateway();
        const container = new Container();
        container.registerInstance(ReviewGateway, gateway);
        container.register(ReviewRepository).inSingletonScope();
        container.register(TakeOverReviewStepUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("takes over the step, keeps the notify choice, and maps the review", async () => {
        const dto = createReviewDto({ id: "review-5" });
        gateway.takeOverStep.mockResolvedValue(dto);

        const result = await useCase.execute(params);

        expect(gateway.takeOverStep).toHaveBeenCalledTimes(1);
        expect(gateway.takeOverStep).toHaveBeenCalledWith(params);
        expect(result.value.id).toBe("review-5");
        expect(result.value.namespace).toBe("cms.article");
    });

    it("returns the gateway's error as the failed Result, with the API's code and data", async () => {
        const error = new GatewayError({
            code: "Workflows/Review/StepNotTakeable",
            message: "Refused.",
            data: { reviewId: "review-1", stepId: "step-1", ownerType: "ai" }
        });
        gateway.takeOverStep.mockRejectedValue(error);

        const result = await useCase.execute(params);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBe(error);
        expect(result.error.is("Workflows/Review/StepNotTakeable")).toBe(true);
        expect(result.error.data).toEqual({
            reviewId: "review-1",
            stepId: "step-1",
            ownerType: "ai"
        });
    });
});
