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
import { ListReviewsAcrossAppsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListReviewsAcrossAppsUseCase } from "./ListReviewsAcrossAppsUseCase.js";

const params: UseCaseAbstraction.Params = {
    scope: "pool",
    where: { state: "inReview" },
    sort: "lastChangedOn_ASC",
    limit: 5,
    after: null
};

describe("ListReviewsAcrossAppsUseCase", () => {
    let gateway: FakeReviewGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeReviewGateway();
        const container = new Container();
        container.registerInstance(ReviewGateway, gateway);
        container.register(ReviewRepository).inSingletonScope();
        container.register(ListReviewsAcrossAppsUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("passes the params unrouted and returns the mapped rows of every app", async () => {
        const cms = createReviewWithFlagsDto({
            review: createReviewDto({ id: "review-1", model: "cms.article" })
        });
        const wb = createReviewWithFlagsDto({
            review: createReviewDto({ id: "review-2", model: "wb.page" })
        });
        gateway.listReviewsAcrossApps.mockResolvedValue({
            data: [cms, wb],
            meta: { cursor: "cursor-1", hasMoreItems: true }
        });

        const page = await useCase.execute(params);

        expect(gateway.listReviewsAcrossApps).toHaveBeenCalledWith(params);
        expect(gateway.listReviews).not.toHaveBeenCalled();
        expect(page.value.items.map(item => item.review.namespace)).toEqual([
            "cms.article",
            "wb.page"
        ]);
        expect(page.value.items[0].review.targetContext.contentTypeName).toBe("Article");
        expect(page.value.meta).toEqual({ cursor: "cursor-1", hasMoreItems: true });
    });

    it("reads a missing meta as no more items", async () => {
        gateway.listReviewsAcrossApps.mockResolvedValue({ data: [], meta: null });

        const page = await useCase.execute(params);

        expect(page.value).toEqual({ items: [], meta: { cursor: null, hasMoreItems: false } });
    });

    it("returns the gateway's error as the failed Result, with the API's code and data", async () => {
        const error = new GatewayError({
            code: "Workflows/Workflow/NotAuthorized",
            message: "Refused.",
            data: { action: "list" }
        });
        gateway.listReviewsAcrossApps.mockRejectedValue(error);

        const result = await useCase.execute(params);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect(result.error.is("Workflows/Workflow/NotAuthorized")).toBe(true);
        expect(result.error.data).toEqual({ action: "list" });
    });
});
