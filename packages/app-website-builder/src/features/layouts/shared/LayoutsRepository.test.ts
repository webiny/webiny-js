import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { WbPageStatus } from "~/constants.js";
import { type WbStatus } from "~/constants.js";
import { type Layout } from "./abstractions.js";
import { LayoutsGateway } from "./abstractions.js";
import { LayoutsRepository } from "./abstractions.js";
import { LayoutsRepository as LayoutsRepositoryImpl } from "./LayoutsRepository.js";
import { LayoutsFeature } from "../feature.js";
import { UnpublishLayoutUseCase } from "../unpublishLayout/abstractions.js";
import { ListLayoutsUseCase } from "../listLayouts/abstractions.js";
import { GetPageLayoutUseCase } from "../getPageLayout/abstractions.js";
import { GatewayError } from "@webiny/app/errors/index.js";

const revision = (version: number, status: WbStatus, live: number | null): Layout => ({
    id: `site#000${version}`,
    entryId: "site",
    status,
    version,
    locked: status !== WbPageStatus.Draft,
    live: live ? { version: live } : null,
    properties: { title: "Site" },
    metadata: {},
    elements: {},
    bindings: {},
    extensions: {},
    createdOn: null,
    savedOn: null,
    modifiedOn: null,
    createdBy: null,
    savedBy: null
});

describe("LayoutsRepository", () => {
    const gateway = {
        list: vi.fn(),
        get: vi.fn(),
        getRevisions: vi.fn(),
        publish: vi.fn(),
        unpublish: vi.fn(),
        createRevisionFrom: vi.fn(),
        deleteRevision: vi.fn(),
        delete: vi.fn()
    };
    let repository: LayoutsRepository.Interface;

    beforeEach(async () => {
        vi.clearAllMocks();
        gateway.list.mockResolvedValue([revision(2, WbPageStatus.Draft, 1)]);
        gateway.getRevisions.mockResolvedValue([
            revision(1, WbPageStatus.Published, 1),
            revision(2, WbPageStatus.Draft, 1)
        ]);

        const container = new Container();
        container.registerInstance(LayoutsGateway, gateway as any);
        container.register(LayoutsRepositoryImpl).inSingletonScope();
        repository = container.resolve(LayoutsRepository);

        await repository.list();
        await repository.getRevisions("site");
    });

    it("returns the gateway's error as the failed result and keeps the cache", async () => {
        gateway.publish.mockRejectedValue(
            new GatewayError({ code: "WebsiteBuilder/Layout/Locked", message: "Locked." })
        );

        const result = await repository.publish("site#0002");

        expect(result.isFail() && result.error.is("WebsiteBuilder/Layout/Locked")).toBe(true);
        expect(repository.layouts[0].status).toBe(WbPageStatus.Draft);
    });

    it("fails with LayoutNotFoundError when the API returns no layout", async () => {
        gateway.get.mockResolvedValue(null);

        const result = await repository.get("missing");

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            expect(result.error.is("WebsiteBuilder/Layout/NotFound")).toBe(true);
            expect(result.error.data).toEqual({ id: "missing" });
        }
    });

    it("stops loading when listing fails", async () => {
        gateway.list.mockRejectedValue(new Error("Network error."));

        const result = await repository.list();

        expect(result.isFail() && result.error.is("Core/Error/Unknown")).toBe(true);
        expect(repository.loading).toBe(false);
        expect(repository.layouts.map(item => item.entryId)).toEqual(["site"]);
    });

    it("keeps revisions newest first", () => {
        expect(repository.getLoadedRevisions("site").map(item => item.version)).toEqual([2, 1]);
    });

    it("unpublishes the previously published revision when another one is published", async () => {
        gateway.publish.mockResolvedValue(revision(2, WbPageStatus.Published, 2));

        await repository.publish("site#0002");

        const [v2, v1] = repository.getLoadedRevisions("site");
        expect(v2.status).toBe(WbPageStatus.Published);
        expect(v1.status).toBe(WbPageStatus.Unpublished);
        expect(v1.live).toEqual({ version: 2 });
        expect(repository.layouts[0].status).toBe(WbPageStatus.Published);
        expect(repository.layouts[0].live).toEqual({ version: 2 });
    });

    it("clears the live revision once it's unpublished", async () => {
        gateway.unpublish.mockResolvedValue(revision(1, WbPageStatus.Unpublished, null));

        await repository.unpublish("site#0001");

        expect(repository.layouts[0].live).toBeNull();
        expect(repository.getLoadedRevisions("site")[1].status).toBe(WbPageStatus.Unpublished);
    });

    it("lists a new revision as the latest one", async () => {
        gateway.createRevisionFrom.mockResolvedValue(revision(3, WbPageStatus.Draft, 1));

        await repository.createRevisionFrom("site#0001");

        expect(repository.layouts.map(item => item.id)).toEqual(["site#0003"]);
        expect(repository.getLoadedRevisions("site").map(item => item.version)).toEqual([3, 2, 1]);
    });

    it("reloads the latest revision once a revision is deleted", async () => {
        gateway.get.mockResolvedValue(revision(1, WbPageStatus.Published, 1));

        await repository.deleteRevision("site#0002");

        expect(gateway.get).toHaveBeenCalledWith("site");
        expect(repository.layouts.map(item => item.id)).toEqual(["site#0001"]);
        expect(repository.getLoadedRevisions("site").map(item => item.version)).toEqual([1]);
    });

    it("drops the layout once its last revision is deleted", async () => {
        gateway.get.mockResolvedValue(null);

        const result = await repository.deleteRevision("site#0002");

        expect(result.isOk()).toBe(true);
        expect(repository.layouts).toEqual([]);
    });

    it("drops a source layout's language versions once its last revision is deleted", async () => {
        const german: Layout = {
            ...revision(1, WbPageStatus.Draft, null),
            id: "site-de#0001",
            entryId: "site-de",
            properties: { title: "Site (de)", sourceLayout: "site" }
        };
        gateway.list.mockResolvedValue([revision(2, WbPageStatus.Draft, 1), german]);
        gateway.getRevisions.mockResolvedValue([german]);
        await repository.list();
        await repository.getRevisions("site-de");
        gateway.get.mockRejectedValue(
            new GatewayError({ message: "Not found.", code: "WebsiteBuilder/Layout/NotFound" })
        );

        await repository.deleteRevision("site#0002");

        expect(repository.layouts).toEqual([]);
        expect(repository.getLoadedRevisions("site")).toEqual([]);
        expect(repository.getLoadedRevisions("site-de")).toEqual([]);
    });

    it("keeps the layout when reloading it fails for another reason", async () => {
        gateway.get.mockRejectedValue(new Error("Network error."));

        const result = await repository.deleteRevision("site#0002");

        expect(result.isOk()).toBe(true);

        expect(repository.layouts.map(item => item.entryId)).toEqual(["site"]);
    });
});

describe("Layout use cases through the GraphQL gateway", () => {
    const createContainer = (response: unknown) => {
        const client = { execute: vi.fn().mockResolvedValue(response) };
        const container = new Container();
        container.registerInstance(MainGraphQLClient, client as any);
        LayoutsFeature.register(container);
        return { container, client };
    };

    it("fails with the API's error, its code and data", async () => {
        const { container } = createContainer({
            websiteBuilder: {
                unpublishLayout: {
                    data: null,
                    error: {
                        code: "WebsiteBuilder/Layout/InUse",
                        message: "Layout is in use.",
                        data: { id: "site", pages: 2, isDefault: true }
                    }
                }
            }
        });

        const result = await container.resolve(UnpublishLayoutUseCase).execute("site#0001");

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            const error = result.error;
            expect(error.is("WebsiteBuilder/Layout/InUse")).toBe(true);
            if (error.is("WebsiteBuilder/Layout/InUse")) {
                expect(error.data).toEqual({ id: "site", pages: 2, isDefault: true });
            }
            expect(error.message).toBe("Layout is in use.");
        }
    });

    it("fails with Core/Error/Unknown when the client throws", async () => {
        const { container, client } = createContainer(null);
        client.execute.mockRejectedValue(new Error("Network error: failed to fetch"));

        const result = await container.resolve(ListLayoutsUseCase).execute();

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            expect(result.error.is("Core/Error/Unknown")).toBe(true);
            expect(result.error.message).toBe("Network error: failed to fetch");
        }
    });

    it("fails with LayoutNotFoundError when no published layout renders the page", async () => {
        const { container, client } = createContainer({
            websiteBuilder: { getPageLayout: { data: null, error: null } }
        });

        const result = await container.resolve(GetPageLayoutUseCase).execute("site", "de");

        expect(result.isFail() && result.error.is("WebsiteBuilder/Layout/NotFound")).toBe(true);
        expect(client.execute.mock.calls[0][0].variables).toEqual({ id: "site", language: "de" });
    });
});
