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
import { ListReviewsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListReviewsUseCase } from "./ListReviewsUseCase.js";

const params: UseCaseAbstraction.Params = {
    app: "wb",
    scope: "assignedToMe",
    where: {},
    sort: "lastChangedOn_ASC",
    limit: 5,
    after: null
};

describe("ListReviewsUseCase", () => {
    let gateway: FakeReviewGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeReviewGateway();
        const container = new Container();
        container.registerInstance(ReviewGateway, gateway);
        container.register(ReviewRepository).inSingletonScope();
        container.register(ListReviewsUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("passes the params with the app and returns the mapped page", async () => {
        const review = createReviewDto({ id: "review-3", model: "wb.page" });
        const item = createReviewWithFlagsDto({ review });
        gateway.listReviews.mockResolvedValue({
            data: [item],
            meta: { cursor: "cursor-1", hasMoreItems: true }
        });

        const page = await useCase.execute(params);

        expect(gateway.listReviews).toHaveBeenCalledWith(params);
        expect(page.value.items.map(entry => entry.review.id)).toEqual(["review-3"]);
        expect(page.value.items[0].review.namespace).toBe("wb.page");
        expect(page.value.meta).toEqual({ cursor: "cursor-1", hasMoreItems: true });
    });

    it("reads a missing meta as no more items (R351)", async () => {
        gateway.listReviews.mockResolvedValue({ data: [], meta: null });

        const page = await useCase.execute(params);

        expect(page.value).toEqual({ items: [], meta: { cursor: null, hasMoreItems: false } });
    });

    it("returns the gateway's error as the failed Result, with the API's code and data", async () => {
        const error = new GatewayError({
            code: "Workflows/Workflow/NotAuthorized",
            message: "Refused.",
            data: { action: "list" }
        });
        gateway.listReviews.mockRejectedValue(error);

        const result = await useCase.execute(params);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBe(error);
        expect(result.error.is("Workflows/Workflow/NotAuthorized")).toBe(true);
        expect(result.error.data).toEqual({ action: "list" });
    });
});
