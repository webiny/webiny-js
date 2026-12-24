import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { createDecorator } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { ListPublishedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { EntryPersistenceError } from "@webiny/api-headless-cms/domain/contentEntry/errors.js";
import { CreatePageRevisionFromUseCase } from "@webiny/api-website-builder/features/pages/CreatePageRevisionFrom/index.js";
import { CreatePageUseCase } from "@webiny/api-website-builder/features/pages/CreatePage/index.js";
import { PublishPageUseCase } from "@webiny/api-website-builder/features/pages/PublishPage/index.js";
import { TrashPageUseCase } from "@webiny/api-website-builder/features/pages/TrashPage/index.js";
import { WbNavigationPagesError } from "~/api/domain/errors.js";
import type { PageListWhere } from "~/api/domain/PageListQuery.js";
import { ListPublishedPagesUseCase } from "~/api/features/ListPublishedPages/abstractions/index.js";
import type { ListPublishedPagesInput } from "~/api/features/ListPublishedPages/abstractions/index.js";
import { useHandler } from "./helpers/useHandler.js";
import { createLanguage } from "./helpers/createLanguage.js";

let storageCalls = 0;
let failStorage = false;
let failResult = false;
let lastLimit: number | undefined;

class CountingListPublishedEntries implements ListPublishedEntriesUseCase.Interface {
    constructor(private readonly decoratee: ListPublishedEntriesUseCase.Interface) {}

    execute: ListPublishedEntriesUseCase.Interface["execute"] = (model, params) => {
        storageCalls++;
        lastLimit = params?.limit;
        if (failStorage) {
            throw new Error("Storage down");
        }
        if (failResult) {
            return Promise.resolve(
                Result.fail(new EntryPersistenceError(new Error("Result down")))
            );
        }
        return this.decoratee.execute(model, params);
    };
}

const CountingDecorator = createDecorator({
    abstraction: ListPublishedEntriesUseCase,
    decorator: CountingListPublishedEntries,
    dependencies: []
});

describe("ListPublishedPagesUseCase", () => {
    let context: ApiCoreContext;

    interface CreatePageParams {
        title: string;
        path: string;
        folderId?: string;
        language?: string;
    }

    const createPage = async ({ title, path, folderId = "root", language }: CreatePageParams) => {
        const result = await context.container.resolve(CreatePageUseCase).execute({
            properties: language ? { title, path, language } : { title, path },
            metadata: {},
            bindings: {},
            elements: [],
            location: { folderId }
        });
        if (result.isFail()) {
            throw result.error;
        }
        return result.value;
    };

    const tick = () => {
        vi.setSystemTime(Date.now() + 1000);
    };

    const createPublished = async (params: CreatePageParams) => {
        tick();
        const page = await createPage(params);
        const result = await context.container.resolve(PublishPageUseCase).execute({ id: page.id });
        if (result.isFail()) {
            throw result.error;
        }
        return page;
    };

    const listOutput = async (input: Partial<ListPublishedPagesInput> = {}) => {
        const result = await context.container
            .resolve(ListPublishedPagesUseCase)
            .execute({ sort: ["publishedOn_DESC"], limit: 10, ...input });
        if (result.isFail()) {
            throw result.error;
        }
        return result.value;
    };

    const list = async (input: Partial<ListPublishedPagesInput> = {}) => {
        const output = await listOutput(input);
        return output.pages;
    };

    const listPaths = async (where?: PageListWhere, language?: string) => {
        const pages = await list({ where, language });
        return pages.map(page => page.path).sort();
    };

    beforeEach(async () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        storageCalls = 0;
        failStorage = false;
        failResult = false;
        lastLimit = undefined;
        context = await useHandler({
            legacyPlugins: [
                (container: Container) => container.registerDecorator(CountingDecorator)
            ]
        }).handler();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe("path prefix", () => {
        beforeEach(async () => {
            await createPublished({ title: "Blog", path: "/blog" });
            await createPublished({ title: "Blog A", path: "/blog/a" });
            await createPublished({ title: "Blogger", path: "/blogger" });
            await createPage({ title: "Blog B", path: "/blog/b" });
        });

        it("should match the segment prefix with a trailing slash", async () => {
            expect(await listPaths({ path_startsWith: "/blog/" })).toEqual(["/blog/a"]);
        });

        // The prefix rule: a prefix without the trailing slash is a plain string prefix.
        it("should match every published page that starts with the string", async () => {
            expect(await listPaths({ path_startsWith: "/blog" })).toEqual([
                "/blog",
                "/blog/a",
                "/blogger"
            ]);
        });

        it("should match the prefix case-insensitively", async () => {
            expect(await listPaths({ path_startsWith: "/Blog/" })).toEqual(["/blog/a"]);
        });

        it("should match the path exactly", async () => {
            expect(await listPaths({ path: "/blog" })).toEqual(["/blog"]);
        });
    });

    it("should match the title with contains and equality", async () => {
        await createPublished({ title: "Hello World", path: "/a" });
        await createPublished({ title: "Other", path: "/b" });

        expect(await listPaths({ title_contains: "World" })).toEqual(["/a"]);
        expect(await listPaths({ title: "Other" })).toEqual(["/b"]);
    });

    it("should filter by language, and leave out pages without one", async () => {
        await createLanguage(context, { name: "German", code: "de" });
        await createPublished({ title: "De", path: "/de/a", language: "de" });
        await createPublished({ title: "None", path: "/none" });

        expect(await listPaths(undefined, "de")).toEqual(["/de/a"]);
        expect(await listPaths()).toEqual(["/de/a", "/none"]);
    });

    it("should combine the language with a where", async () => {
        await createLanguage(context, { name: "German", code: "de" });
        await createPublished({ title: "De", path: "/de/blog", language: "de" });
        await createPublished({ title: "De other", path: "/de/other", language: "de" });
        await createPublished({ title: "Blog", path: "/blog" });

        expect(await listPaths({ path_startsWith: "/de/blog" }, "de")).toEqual(["/de/blog"]);
    });

    it("should filter by folder, also inside OR", async () => {
        await createPublished({ title: "A", path: "/a", folderId: "f1" });
        await createPublished({ title: "B", path: "/b", folderId: "f2" });
        await createPublished({ title: "C", path: "/c", folderId: "f3" });

        expect(await listPaths({ folderId: "f1" })).toEqual(["/a"]);
        expect(await listPaths({ OR: [{ folderId: "f1" }, { folderId: "f2" }] })).toEqual([
            "/a",
            "/b"
        ]);
        expect(
            await listPaths({ OR: [{ folderId: "f1" }, { path: "/c" }, { title: "none" }] })
        ).toEqual(["/a", "/c"]);
    });

    it("should skip draft-only and trashed pages", async () => {
        await createPublished({ title: "Published", path: "/published" });
        await createPage({ title: "Draft", path: "/draft" });
        const trashed = await createPublished({ title: "Trashed", path: "/trashed" });
        const trash = await context.container.resolve(TrashPageUseCase).execute({
            id: trashed.id
        });
        if (trash.isFail()) {
            throw trash.error;
        }

        expect(await listPaths()).toEqual(["/published"]);
    });

    it("should sort newest first by default and oldest first on request", async () => {
        const first = await createPublished({ title: "First", path: "/first" });
        await createPublished({ title: "Second", path: "/second" });
        await createPublished({ title: "Third", path: "/third" });
        /*
         * Republishing the oldest page must not reorder the list: `publishedOn` is the first
         * publish, not the last.
         */
        const revision = await context.container
            .resolve(CreatePageRevisionFromUseCase)
            .execute({ id: first.id });
        if (revision.isFail()) {
            throw revision.error;
        }
        tick();
        const republished = await context.container
            .resolve(PublishPageUseCase)
            .execute({ id: revision.value.id });
        if (republished.isFail()) {
            throw republished.error;
        }

        const newest = await list();
        const oldest = await list({ sort: ["publishedOn_ASC"] });

        expect(newest.map(page => page.path)).toEqual(["/third", "/second", "/first"]);
        expect(oldest.map(page => page.path)).toEqual(["/first", "/second", "/third"]);
    });

    it("should respect the limit and pass it explicitly", async () => {
        await createPublished({ title: "First", path: "/first" });
        await createPublished({ title: "Second", path: "/second" });
        await createPublished({ title: "Third", path: "/third" });

        const pages = await list({ limit: 2 });

        expect(pages.map(page => page.path)).toEqual(["/third", "/second"]);
        expect(lastLimit).toBe(2);
    });

    it("should report the match count beyond the limit", async () => {
        await createPublished({ title: "Blog A", path: "/blog/a" });
        await createPublished({ title: "Blog B", path: "/blog/b" });
        await createPublished({ title: "Blog C", path: "/blog/c" });
        await createPublished({ title: "Other", path: "/other" });

        const output = await listOutput({ where: { path_startsWith: "/blog/" }, limit: 1 });

        expect(output.pages).toHaveLength(1);
        expect(output.totalCount).toBe(3);
    });

    it("should map root entry id and title", async () => {
        const page = await createPublished({ title: "Page A", path: "/page-a" });

        const pages = await list();

        expect(pages).toHaveLength(1);
        expect(pages[0]).toMatchObject({
            entryId: page.entryId,
            rootEntryId: page.entryId,
            title: "Page A",
            path: "/page-a"
        });
    });

    it("should return pages for an identity without page permissions", async () => {
        await createPublished({ title: "Page A", path: "/page-a" });
        const limitedContext = await useHandler({
            identity: { id: "limited", type: "admin", displayName: "Limited" },
            permissions: []
        }).handler();

        const result = await limitedContext.container
            .resolve(ListPublishedPagesUseCase)
            .execute({ sort: ["publishedOn_DESC"], limit: 10 });

        expect(result.isOk()).toBe(true);
        expect(result.value?.pages).toHaveLength(1);
        expect(result.value?.pages[0].path).toBe("/page-a");
    });

    it("should make one storage call", async () => {
        await createPublished({ title: "A", path: "/a" });
        storageCalls = 0;

        await list();

        expect(storageCalls).toBe(1);
    });

    it("should return an error Result when the storage read fails", async () => {
        failStorage = true;

        const result = await context.container
            .resolve(ListPublishedPagesUseCase)
            .execute({ sort: ["publishedOn_DESC"], limit: 10 });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(WbNavigationPagesError);
        expect(result.error?.message).toBe("Storage down");
    });

    it("should return an error Result when the CMS read returns a failed Result", async () => {
        failResult = true;

        const result = await context.container
            .resolve(ListPublishedPagesUseCase)
            .execute({ sort: ["publishedOn_DESC"], limit: 10 });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(WbNavigationPagesError);
        expect(result.error?.message).toBe("Result down");
    });
});
