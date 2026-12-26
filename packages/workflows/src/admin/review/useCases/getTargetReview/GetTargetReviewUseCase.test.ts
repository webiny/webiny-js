// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { ReviewTarget } from "~/admin/review/domain/types.js";
import { ReviewGateway } from "~/admin/review/gateway/abstractions.js";
import { ReviewRepository } from "~/admin/review/repository/ReviewRepository.js";
import { createFakeReviewGateway } from "~/admin/review/testing/fakeReviewGateway.js";
import type { FakeReviewGateway } from "~/admin/review/testing/fakeReviewGateway.js";
import { createReviewWithFlagsDto } from "~/admin/review/testing/reviewFixtures.js";
import { createViewerFlagsDto } from "~/admin/review/testing/reviewFixtures.js";
import { GetTargetReviewUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetTargetReviewUseCase } from "./GetTargetReviewUseCase.js";

const target: ReviewTarget = { namespace: "cms.article", targetRevisionId: "entry-1#0001" };

describe("GetTargetReviewUseCase", () => {
    let gateway: FakeReviewGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeReviewGateway();
        const container = new Container();
        container.registerInstance(ReviewGateway, gateway);
        container.register(ReviewRepository).inSingletonScope();
        container.register(GetTargetReviewUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("passes the target and maps the review with its flags", async () => {
        const flags = createViewerFlagsDto({ canApprove: true });
        const dto = createReviewWithFlagsDto({ flags });
        gateway.getTargetReview.mockResolvedValue(dto);

        const result = await useCase.execute(target);

        expect(gateway.getTargetReview).toHaveBeenCalledWith(target);
        expect(result.value.review.id).toBe("review-1");
        expect(result.value.review.namespace).toBe("cms.article");
        expect(result.value.flags.canApprove).toBe(true);
    });

    it("fails with TargetReviewNotFound when the revision has no review", async () => {
        gateway.getTargetReview.mockResolvedValue(null);

        const result = await useCase.execute(target);

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Workflows/Review/TargetReviewNotFound")).toBe(true);
        expect(result.error.data).toEqual(target);
    });

    it("returns the gateway's error as the failed Result, with the API's code and data", async () => {
        const error = new GatewayError({
            code: "Workflows/Workflow/NotAuthorized",
            message: "Refused.",
            data: { action: "read" }
        });
        gateway.getTargetReview.mockRejectedValue(error);

        const result = await useCase.execute(target);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBe(error);
        expect(result.error.is("Workflows/Workflow/NotAuthorized")).toBe(true);
        expect(result.error.data).toEqual({ action: "read" });
    });
});
