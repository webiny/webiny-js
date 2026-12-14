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
import { createStepRunInfoDto } from "~/admin/review/testing/reviewFixtures.js";
import { GetStepRunUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetStepRunUseCase } from "./GetStepRunUseCase.js";

const params: UseCaseAbstraction.Params = {
    namespace: "cms.article",
    reviewId: "review-1",
    stepId: "step-1",
    taskId: "task-1"
};

describe("GetStepRunUseCase", () => {
    let gateway: FakeReviewGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeReviewGateway();
        const container = new Container();
        container.registerInstance(ReviewGateway, gateway);
        container.register(ReviewRepository).inSingletonScope();
        container.register(GetStepRunUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("passes the ids and maps the info of the task", async () => {
        const dto = createStepRunInfoDto({ taskId: "task-1", status: "done", iterations: 2 });
        gateway.getStepRun.mockResolvedValue(dto);

        const result = await useCase.execute(params);

        expect(gateway.getStepRun).toHaveBeenCalledWith(params);
        expect(result.value).toMatchObject({ taskId: "task-1", status: "done", iterations: 2 });
    });

    it("fails with StepRunGone when the task is gone (R257)", async () => {
        gateway.getStepRun.mockResolvedValue(null);

        const result = await useCase.execute(params);

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Workflows/Review/StepRunGone")).toBe(true);
        expect(result.error.data).toEqual({
            reviewId: params.reviewId,
            stepId: params.stepId,
            taskId: params.taskId
        });
    });

    it("returns the gateway's error as the failed Result, with the API's code and data", async () => {
        const error = new GatewayError({
            code: "Workflows/Review/NotFound",
            message: "Refused.",
            data: { id: "review-1" }
        });
        gateway.getStepRun.mockRejectedValue(error);

        const result = await useCase.execute(params);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBe(error);
        expect(result.error.is("Workflows/Review/NotFound")).toBe(true);
        expect(result.error.data).toEqual({ id: "review-1" });
    });
});
