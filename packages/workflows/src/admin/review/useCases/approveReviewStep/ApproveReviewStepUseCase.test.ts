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
import { ApproveReviewStepUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ApproveReviewStepUseCase } from "./ApproveReviewStepUseCase.js";

const params: UseCaseAbstraction.Params = {
    namespace: "cms.article",
    reviewId: "review-1",
    stepId: "step-1",
    comment: "Looks good."
};

describe("ApproveReviewStepUseCase", () => {
    let gateway: FakeReviewGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeReviewGateway();
        const container = new Container();
        container.registerInstance(ReviewGateway, gateway);
        container.register(ReviewRepository).inSingletonScope();
        container.register(ApproveReviewStepUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("approves the step with the comment and maps the review", async () => {
        const dto = createReviewDto({ id: "review-5" });
        gateway.approveStep.mockResolvedValue(dto);

        const result = await useCase.execute(params);

        expect(gateway.approveStep).toHaveBeenCalledTimes(1);
        expect(gateway.approveStep).toHaveBeenCalledWith(params);
        expect(result.value.id).toBe("review-5");
        expect(result.value.namespace).toBe("cms.article");
    });

    it("keeps a null comment", async () => {
        const dto = createReviewDto();
        gateway.approveStep.mockResolvedValue(dto);
        const withoutComment: UseCaseAbstraction.Params = { ...params, comment: null };

        await useCase.execute(withoutComment);

        expect(gateway.approveStep).toHaveBeenCalledWith(withoutComment);
    });

    it("returns the gateway's error as the failed Result, with the API's code and data", async () => {
        const error = new GatewayError({
            code: "Workflows/Review/NotOwner",
            message: "Refused.",
            data: { reviewId: "review-1", stepId: "step-1" }
        });
        gateway.approveStep.mockRejectedValue(error);

        const result = await useCase.execute(params);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBe(error);
        expect(result.error.is("Workflows/Review/NotOwner")).toBe(true);
        expect(result.error.data).toEqual({ reviewId: "review-1", stepId: "step-1" });
    });
});
