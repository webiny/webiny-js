import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { Page } from "~/domain/Page/index.js";
import { pageListCache } from "~/domain/Page/index.js";
import { ListPagesGateway } from "~/features/pages/listPages/abstractions.js";
import { GetLayoutPreviewPageUseCase } from "./abstractions.js";
import { LayoutPreviewPagesGateway } from "./abstractions.js";
import { ListLayoutPreviewPagesUseCase } from "./abstractions.js";
import { LayoutPreviewPagesFeature } from "./feature.js";

const page = (id: string, title: string, path: string, language: string) =>
    Page.create({ id, entryId: id.split("#")[0], properties: { title, path, language } });

describe("ListLayoutPreviewPages", () => {
    const gateway = { execute: vi.fn() };
    let useCase: ListLayoutPreviewPagesUseCase.Interface;

    beforeEach(() => {
        vi.clearAllMocks();
        pageListCache.clear();
        gateway.execute.mockResolvedValue({
            data: [
                page("home#0002", "Home", "/", "en"),
                page("ueber#0001", "Über uns", "/de/ueber-uns", "de"),
                page("about#0001", "About", "/about", "en")
            ],
            meta: { cursor: null, totalCount: 3, hasMoreItems: false }
        });

        const container = new Container();
        container.registerInstance(MainGraphQLClient, { execute: vi.fn() } as any);
        LayoutPreviewPagesFeature.register(container);
        container.registerInstance(ListPagesGateway, gateway);
        useCase = container.resolve(ListLayoutPreviewPagesUseCase);
    });

    it("lists the most recently saved pages in every language, by title", async () => {
        const result = await useCase.execute();

        expect(gateway.execute).toHaveBeenCalledWith({
            limit: 50,
            sort: ["savedOn_DESC"],
            search: undefined
        });
        expect(result.value).toEqual([
            { id: "about#0001", title: "About", path: "/about" },
            { id: "home#0002", title: "Home", path: "/" },
            { id: "ueber#0001", title: "Über uns", path: "/de/ueber-uns" }
        ]);
        // Listed through the pages list, which keeps what it loads in its cache.
        expect(pageListCache.getItems().map(item => item.id)).toHaveLength(3);
    });

    it("searches the pages by the typed text", async () => {
        await useCase.execute("  about ");

        expect(gateway.execute).toHaveBeenCalledWith(expect.objectContaining({ search: "about" }));
    });

    it("lists the latest pages for an empty search", async () => {
        await useCase.execute("   ");

        expect(gateway.execute).toHaveBeenCalledWith(
            expect.objectContaining({ search: undefined })
        );
    });

    it("fails with the error listing the pages failed with", async () => {
        const gatewayError = new GatewayError({
            code: "WebsiteBuilder/Page/NotAuthorized",
            message: "Nope"
        });
        gateway.execute.mockRejectedValue(gatewayError);

        const result = await useCase.execute();

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect(result.error.code).toBe("WebsiteBuilder/Page/NotAuthorized");
        expect((result.error as DomainError).reason).toBe(gatewayError);
    });
});

describe("GetLayoutPreviewPage", () => {
    const gateway = { getPage: vi.fn() };
    let useCase: GetLayoutPreviewPageUseCase.Interface;

    beforeEach(() => {
        vi.clearAllMocks();
        const container = new Container();
        container.registerInstance(MainGraphQLClient, { execute: vi.fn() } as any);
        LayoutPreviewPagesFeature.register(container);
        container.registerInstance(LayoutPreviewPagesGateway, gateway);
        useCase = container.resolve(GetLayoutPreviewPageUseCase);
    });

    it("returns the page", async () => {
        const page = { id: "home#0002", properties: {}, elements: {}, bindings: {} };
        gateway.getPage.mockResolvedValue(page);

        const result = await useCase.execute("home#0002");

        expect(result.value).toEqual(page);
    });

    it("fails with PageNotFoundError when there is no page", async () => {
        gateway.getPage.mockResolvedValue(null);

        const result = await useCase.execute("gone#0001");

        expect(result.isFail()).toBe(true);
        expect(result.error.is("WebsiteBuilder/Page/NotFound")).toBe(true);
        expect(result.error.data).toEqual({ id: "gone#0001" });
    });

    it("fails with a DomainError when the gateway throws", async () => {
        gateway.getPage.mockRejectedValue(new Error("Network error"));

        const result = await useCase.execute("home#0002");

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(Error);
        expect(result.error.message).toBe("Network error");
    });
});
