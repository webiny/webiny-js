// @vitest-environment jsdom
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { ListModelsUseCase } from "@webiny/app-headless-cms/features/model/listModels/abstractions.js";
import { ReviewWidgetSource } from "@webiny/workflows/admin/review/widgetSource/abstractions.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { ModelsCache } from "@webiny/app-headless-cms/features/model/abstractions.js";
import type { CmsModel } from "@webiny/app-headless-cms/types.js";
import { ReviewContentAdapter } from "@webiny/workflows/admin/review/content/abstractions.js";
import { ReviewAppGateway } from "@webiny/workflows/admin/review/appGateway/abstractions.js";
import { CmsReviewContentAdapter } from "./CmsReviewContentAdapter/abstractions.js";
import { CmsReviewRowProvider } from "./CmsReviewRowProvider/abstractions.js";
import { CmsReviewGateway } from "./CmsReviewGateway/CmsReviewGateway.js";
import { CmsReviewFeature } from "./feature.js";

describe("CmsReviewFeature", () => {
    const client = { execute: vi.fn() };
    let container: Container;

    beforeEach(() => {
        client.execute.mockReset();

        container = new Container();
        container.registerInstance(MainGraphQLClient, client);
        const modelsCache = new ListCache<CmsModel>("modelId");
        container.registerInstance(ModelsCache, modelsCache);
        CmsReviewFeature.register(container);
    });

    it("resolves the content adapter and the row provider and nothing else (R354)", () => {
        const resolved = CmsReviewFeature.resolve(container);
        const keys = Object.keys(resolved).sort();

        expect(keys).toEqual(["contentAdapter", "rowProvider"]);
        expect(resolved.contentAdapter).toBe(container.resolve(CmsReviewContentAdapter));
        expect(resolved.rowProvider).toBe(container.resolve(CmsReviewRowProvider));
    });

    it("binds CmsReviewGateway itself to the shared review app token, once (R347, R358)", () => {
        const gateways = container.resolveAll(ReviewAppGateway);

        expect(gateways).toHaveLength(1);
        expect(Object.getPrototypeOf(gateways[0])).toBe(CmsReviewGateway.prototype);
        expect(gateways[0].app).toBe("cms");
    });

    it("registers the content adapter once under the shared token", () => {
        const adapters = container.resolveAll(ReviewContentAdapter);

        expect(adapters).toHaveLength(1);
        expect(adapters[0]).toBe(container.resolve(CmsReviewContentAdapter));
    });

    it("registers the gateway and the adapter as singletons", () => {
        const [firstGateway] = container.resolveAll(ReviewAppGateway);
        const [secondGateway] = container.resolveAll(ReviewAppGateway);
        const firstAdapter = container.resolve(CmsReviewContentAdapter);
        const secondAdapter = container.resolve(CmsReviewContentAdapter);

        expect(firstGateway).toBe(secondGateway);
        expect(firstAdapter).toBe(secondAdapter);
    });

    it("claims the CMS namespaces only", () => {
        const [gateway] = container.resolveAll(ReviewAppGateway);

        expect(gateway.canHandle("cms.article")).toBe(true);
        expect(gateway.canHandle("wb.page")).toBe(false);
    });

    it("sends the CMS document and resolves with the envelope (R204)", async () => {
        client.execute.mockResolvedValue({
            cms: { getCmsEntryTargetReview: { data: null, error: null } }
        });
        const [gateway] = container.resolveAll(ReviewAppGateway);

        const envelope = await gateway.getTargetReview({
            namespace: "cms.article",
            targetRevisionId: "entry-1#0001"
        });

        expect(envelope).toEqual({ data: null, error: null });
        expect(client.execute).toHaveBeenCalledTimes(1);
        expect(client.execute.mock.calls[0][0].variables).toEqual({
            modelId: "article",
            revisionId: "entry-1#0001"
        });
    });

    it("registers the CMS widget source: its row provider and one namespace per bindable model (D1)", async () => {
        const listModels = vi.fn(async () => {
            return Result.ok([
                { modelId: "press", name: "Press release", tags: [] },
                { modelId: "article", name: "Article", tags: [] },
                { modelId: "hidden", name: "Hidden", tags: ["$publishing:false"] }
            ] as unknown as CmsModel[]);
        });
        container.registerInstance(ListModelsUseCase, { execute: listModels });

        const sources = container.resolveAll(ReviewWidgetSource);

        expect(sources).toHaveLength(1);
        expect(sources[0].rowProvider).toBe(container.resolve(CmsReviewRowProvider));
        expect(await sources[0].listNamespaces()).toEqual(["cms.article", "cms.press"]);
    });

    it("gives the widgets no CMS namespaces when the models fail to load", async () => {
        const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
        container.registerInstance(ListModelsUseCase, {
            execute: async () => Result.fail(new DomainError({ message: "network" }))
        });

        const [source] = container.resolveAll(ReviewWidgetSource);

        expect(await source.listNamespaces()).toEqual([]);
        expect(error).not.toHaveBeenCalled();
        error.mockRestore();
    });
});
