import { describe, expect, it, vi } from "vitest";
import type { Container } from "@webiny/di";
import { Container as DiContainer } from "@webiny/di";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { WbPageToolsFeature } from "~/features/ai/pageToolsFeature.js";
import { CreatePageUseCase } from "~/features/pages/CreatePage/index.js";
import { GetPageByIdUseCase } from "~/features/pages/GetPageById/index.js";
import { useHandler } from "./utils/useHandler.js";

interface ListedPages {
    pages: { id: string; title: string; live: { version: number } | null }[];
    meta: { cursor: string | null; hasMoreItems: boolean; totalCount: number };
}

const getHandler = (container: Container, name: string) => {
    const tool = container
        .resolveAll(AiSdkToolDefinition)
        .find(candidate => candidate.name === name);

    if (!tool) {
        throw new Error(`Tool "${name}" is not registered.`);
    }

    return { tool, handler: container.resolveImplementation(tool.handler) };
};

interface ListPagesHandler {
    execute(input: Record<string, unknown>): Promise<ListedPages>;
}

const getListPagesHandler = (container: Container): ListPagesHandler => {
    const { handler } = getHandler(container, "listPages");
    return handler as unknown as ListPagesHandler;
};

const createPage = async (
    container: Container,
    input: { title: string; path: string; folderId?: string }
) => {
    const result = await container.resolve(CreatePageUseCase).execute({
        location: { folderId: input.folderId ?? "root" },
        properties: { title: input.title, path: input.path },
        metadata: { documentType: "page", pageType: "static" },
        elements: {},
        bindings: {},
        extensions: {}
    });
    if (result.isFail()) {
        throw result.error;
    }
    return result.value;
};

describe("page tools registration", () => {
    it("registers the page tools without any AI page generation flag", () => {
        const container = new DiContainer();
        WbPageToolsFeature.register(container);

        const names = container.resolveAll(AiSdkToolDefinition).map(tool => tool.name);

        expect(names).toEqual(["listPages", "getPage", "publishPage", "unpublishPage"]);
    });

    it("are in the Website Builder feature, available to the assistant and MCP alike", async () => {
        const ctx = await useHandler().handler();

        for (const name of ["listPages", "getPage", "publishPage", "unpublishPage"]) {
            const { tool } = getHandler(ctx.container, name);
            expect(tool.availableIn).toBeUndefined();
        }
    });

    it("reads are read-only, publishing and unpublishing need approval", async () => {
        const ctx = await useHandler().handler();

        expect(getHandler(ctx.container, "listPages").tool.annotations).toEqual({
            readOnlyHint: true,
            idempotentHint: true
        });
        expect(getHandler(ctx.container, "getPage").tool.annotations).toEqual({
            readOnlyHint: true,
            idempotentHint: true
        });
        expect(getHandler(ctx.container, "publishPage").tool.annotations).toEqual({
            readOnlyHint: false,
            idempotentHint: true
        });
        expect(getHandler(ctx.container, "unpublishPage").tool.annotations).toEqual({
            readOnlyHint: false,
            idempotentHint: true
        });
    });
});

describe("listPages tool", () => {
    it("lists pages without their content, filters by search and folder, and pages through results", async () => {
        const ctx = await useHandler().handler();
        const handler = getListPagesHandler(ctx.container);

        await createPage(ctx.container, { title: "Alpha Landing", path: "/alpha" });
        await createPage(ctx.container, { title: "Beta Pricing", path: "/beta-pricing" });
        await createPage(ctx.container, {
            title: "Gamma Contact",
            path: "/gamma",
            folderId: "folder-1"
        });

        // Storage may be eventually consistent (OpenSearch).
        const all = await vi.waitFor(
            async () => {
                const listed = await handler.execute({});
                expect(listed.meta.totalCount).toBe(3);
                return listed;
            },
            { timeout: 10_000, interval: 250 }
        );

        expect(all.pages.map(page => page.title).sort()).toEqual([
            "Alpha Landing",
            "Beta Pricing",
            "Gamma Contact"
        ]);
        const alpha = all.pages.find(page => page.title === "Alpha Landing");
        expect(alpha).toEqual({
            id: expect.stringMatching(/#0001$/),
            entryId: expect.any(String),
            title: "Alpha Landing",
            path: "/alpha",
            status: "draft",
            version: 1,
            folderId: "root",
            createdOn: expect.any(String),
            savedOn: expect.any(String),
            live: null
        });
        expect(alpha).not.toHaveProperty("elements");
        expect(alpha).not.toHaveProperty("bindings");

        const searched = await handler.execute({ search: "Pricing" });
        expect(searched.pages.map(page => page.title)).toEqual(["Beta Pricing"]);

        const inFolder = await handler.execute({ folderId: "folder-1" });
        expect(inFolder.pages.map(page => page.title)).toEqual(["Gamma Contact"]);

        const first = await handler.execute({ limit: 2 });
        expect(first.pages).toHaveLength(2);
        expect(first.meta.hasMoreItems).toBe(true);
        expect(first.meta.cursor).toEqual(expect.any(String));

        const second = await handler.execute({ limit: 2, after: first.meta.cursor });
        expect(second.pages).toHaveLength(1);
        expect(second.meta.hasMoreItems).toBe(false);

        const seen = [...first.pages, ...second.pages].map(page => page.id).sort();
        expect(seen).toEqual(all.pages.map(page => page.id).sort());
    });

    it("filters by status", async () => {
        const ctx = await useHandler().handler();
        const handler = getListPagesHandler(ctx.container);
        const publish = getHandler(ctx.container, "publishPage").handler;

        const draft = await createPage(ctx.container, { title: "Draft One", path: "/draft-one" });
        const published = await createPage(ctx.container, {
            title: "Published One",
            path: "/published-one"
        });
        await publish.execute({ id: published.id });

        const listed = await vi.waitFor(
            async () => {
                const result = await handler.execute({ status: "published" });
                expect(result.pages).toHaveLength(1);
                return result;
            },
            { timeout: 10_000, interval: 250 }
        );

        expect(listed.pages[0].id).toBe(published.id);
        expect(listed.pages[0].live).toEqual({ version: 1 });

        const drafts = await handler.execute({ status: "draft" });
        expect(drafts.pages.map(page => page.id)).toEqual([draft.id]);
    });
});

describe("getPage tool", () => {
    it("reads one page revision with its metadata, without its content", async () => {
        const ctx = await useHandler().handler();
        const { handler } = getHandler(ctx.container, "getPage");
        const page = await createPage(ctx.container, { title: "About", path: "/about" });

        const read = await handler.execute({ id: page.id });

        expect(read).toMatchObject({
            id: page.id,
            entryId: page.entryId,
            title: "About",
            path: "/about",
            status: "draft",
            version: 1,
            folderId: "root",
            live: null,
            metadata: { documentType: "page", pageType: "static" },
            revisionDescription: expect.any(String)
        });
        expect(read).not.toHaveProperty("elements");
    });

    it("tells the agent where to find the id of a page that doesn't exist", async () => {
        const ctx = await useHandler().handler();
        const { handler } = getHandler(ctx.container, "getPage");

        await expect(handler.execute({ id: "no-such-page#0001" })).rejects.toThrow(
            'Page "no-such-page#0001" was not found. Call listPages to find the page\'s id.'
        );
    });
});

describe("publishPage and unpublishPage tools", () => {
    it("publish a page and take it off the website again", async () => {
        const ctx = await useHandler().handler();
        const publish = getHandler(ctx.container, "publishPage").handler;
        const unpublish = getHandler(ctx.container, "unpublishPage").handler;
        const getPageById = ctx.container.resolve(GetPageByIdUseCase);
        const page = await createPage(ctx.container, { title: "Launch", path: "/launch" });

        const published = await publish.execute({ id: page.id });

        expect(published).toMatchObject({
            id: page.id,
            status: "published",
            live: { version: 1 }
        });
        const afterPublish = await getPageById.execute(page.id);
        if (afterPublish.isFail()) {
            throw afterPublish.error;
        }
        expect(afterPublish.value.status).toBe("published");

        const unpublished = await unpublish.execute({ id: page.id });

        expect(unpublished).toMatchObject({ id: page.id, status: "unpublished", live: null });
        const afterUnpublish = await getPageById.execute(page.id);
        if (afterUnpublish.isFail()) {
            throw afterUnpublish.error;
        }
        expect(afterUnpublish.value.status).toBe("unpublished");
    });

    it("tell the agent where to find the id of a page that doesn't exist", async () => {
        const ctx = await useHandler().handler();
        const publish = getHandler(ctx.container, "publishPage").handler;
        const unpublish = getHandler(ctx.container, "unpublishPage").handler;

        await expect(publish.execute({ id: "no-such-page#0001" })).rejects.toThrow(
            /was not found\. Call listPages to find the page's id\./
        );
        await expect(unpublish.execute({ id: "no-such-page#0001" })).rejects.toThrow(
            /was not found\. Call listPages to find the page's id\./
        );
    });
});

describe("page tools without Website Builder access", () => {
    it("report what the page use cases refused", async () => {
        const ctx = await useHandler({ permissions: [] }).handler();

        await expect(getHandler(ctx.container, "listPages").handler.execute({})).rejects.toThrow(
            /^Could not list pages: /
        );
        await expect(
            getHandler(ctx.container, "getPage").handler.execute({ id: "page-1#0001" })
        ).rejects.toThrow(/^Could not read the page: /);
        await expect(
            getHandler(ctx.container, "publishPage").handler.execute({ id: "page-1#0001" })
        ).rejects.toThrow(/^Could not publish the page: /);
        await expect(
            getHandler(ctx.container, "unpublishPage").handler.execute({ id: "page-1#0001" })
        ).rejects.toThrow(/^Could not unpublish the page: /);
    });
});
