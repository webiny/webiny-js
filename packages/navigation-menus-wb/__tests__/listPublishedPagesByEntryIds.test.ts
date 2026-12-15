import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createDecorator } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { GetPublishedEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import { EntryPersistenceError } from "@webiny/api-headless-cms/domain/contentEntry/errors.js";
import { WbNavigationPagesError } from "~/api/domain/errors.js";
import { CreatePageUseCase } from "@webiny/api-website-builder/features/pages/CreatePage/index.js";
import { PublishPageUseCase } from "@webiny/api-website-builder/features/pages/PublishPage/index.js";
import { TrashPageUseCase } from "@webiny/api-website-builder/features/pages/TrashPage/index.js";
import { TranslatePageUseCase } from "@webiny/api-website-builder/features/pages/TranslatePage/index.js";
import { ListPublishedPagesByEntryIdsUseCase } from "~/api/features/ListPublishedPagesByEntryIds/abstractions/index.js";
import { useHandler } from "./helpers/useHandler.js";
import { createLanguage } from "./helpers/createLanguage.js";

let storageCalls = 0;
let failStorage = false;

class CountingGetPublishedEntriesByIds implements GetPublishedEntriesByIdsRepository.Interface {
    constructor(private readonly decoratee: GetPublishedEntriesByIdsRepository.Interface) {}

    execute: GetPublishedEntriesByIdsRepository.Interface["execute"] = (model, ids) => {
        storageCalls++;
        if (failStorage) {
            return Promise.resolve(
                Result.fail(new EntryPersistenceError(new Error("Storage down")))
            );
        }
        return this.decoratee.execute(model, ids);
    };
}

const CountingDecorator = createDecorator({
    abstraction: GetPublishedEntriesByIdsRepository,
    decorator: CountingGetPublishedEntriesByIds,
    dependencies: []
});

describe("ListPublishedPagesByEntryIdsUseCase", () => {
    let context: ApiCoreContext;

    const createPage = async (title: string, path: string) => {
        const result = await context.container.resolve(CreatePageUseCase).execute({
            properties: { title, path },
            metadata: {},
            bindings: {},
            elements: [],
            location: { folderId: "root" }
        });
        if (result.isFail()) {
            throw result.error;
        }
        return result.value;
    };

    const publish = async (id: string) => {
        const result = await context.container.resolve(PublishPageUseCase).execute({ id });
        if (result.isFail()) {
            throw result.error;
        }
        return result.value;
    };

    const list = async (entryIds: string[]) => {
        const result = await context.container
            .resolve(ListPublishedPagesByEntryIdsUseCase)
            .execute(entryIds);
        if (result.isFail()) {
            throw result.error;
        }
        return result.value;
    };

    beforeEach(async () => {
        storageCalls = 0;
        failStorage = false;
        context = await useHandler({
            legacyPlugins: [
                (container: Container) => container.registerDecorator(CountingDecorator)
            ]
        }).handler();
    });

    it("should return a published root page", async () => {
        const page = await createPage("Page A", "/page-a");
        await publish(page.id);

        const pages = await list([page.entryId]);

        expect(pages).toHaveLength(1);
        expect(pages[0]).toMatchObject({
            entryId: page.entryId,
            rootEntryId: page.entryId,
            title: "Page A",
            path: "/page-a"
        });
        expect(typeof pages[0].lastPublishedOn).toBe("string");
    });

    it("should return the root entry id and language of a translation", async () => {
        await createLanguage(context, { name: "German", code: "de" });
        const root = await createPage("Page A", "/page-a");
        await publish(root.id);

        const translated = await context.container.resolve(TranslatePageUseCase).execute({
            pageId: root.id,
            languageCode: "de",
            folderId: "de-folder"
        });
        if (translated.isFail()) {
            throw translated.error;
        }
        await publish(translated.value.id);

        const pages = await list([translated.value.entryId]);

        expect(pages).toHaveLength(1);
        expect(pages[0]).toMatchObject({
            entryId: translated.value.entryId,
            rootEntryId: root.entryId,
            language: "de",
            path: "/de/page-a"
        });
    });

    it("should skip draft-only and trashed pages", async () => {
        const published = await createPage("Published", "/published");
        await publish(published.id);
        const draft = await createPage("Draft", "/draft");
        const trashed = await createPage("Trashed", "/trashed");
        await publish(trashed.id);
        const trash = await context.container.resolve(TrashPageUseCase).execute({
            id: trashed.id
        });
        if (trash.isFail()) {
            throw trash.error;
        }

        const pages = await list([published.entryId, draft.entryId, trashed.entryId]);

        expect(pages.map(page => page.entryId)).toEqual([published.entryId]);
    });

    it("should return pages for an identity without page permissions", async () => {
        const handler = useHandler({
            identity: { id: "limited", type: "admin", displayName: "Limited" },
            permissions: []
        });
        const admin = useHandler();
        const adminContext = await admin.handler();
        const created = await adminContext.container.resolve(CreatePageUseCase).execute({
            properties: { title: "Page A", path: "/page-a" },
            metadata: {},
            bindings: {},
            elements: [],
            location: { folderId: "root" }
        });
        if (created.isFail()) {
            throw created.error;
        }
        const published = await adminContext.container
            .resolve(PublishPageUseCase)
            .execute({ id: created.value.id });
        if (published.isFail()) {
            throw published.error;
        }

        const limitedContext = await handler.handler();
        const result = await limitedContext.container
            .resolve(ListPublishedPagesByEntryIdsUseCase)
            .execute([created.value.entryId]);

        expect(result.isOk()).toBe(true);
        expect(result.value).toHaveLength(1);
        expect(result.value?.[0].title).toBe("Page A");
    });

    it("should return an error Result when the storage read fails", async () => {
        const page = await createPage("Page A", "/page-a");
        await publish(page.id);
        failStorage = true;

        const result = await context.container
            .resolve(ListPublishedPagesByEntryIdsUseCase)
            .execute([page.entryId]);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(WbNavigationPagesError);
        expect(result.error?.message).toBe("Storage down");
    });

    it("should make no storage call for empty input", async () => {
        const pages = await list([]);

        expect(pages).toEqual([]);
        expect(storageCalls).toBe(0);
    });

    it("should make one storage call for several ids", async () => {
        const a = await createPage("A", "/a");
        const b = await createPage("B", "/b");
        await publish(a.id);
        await publish(b.id);
        storageCalls = 0;

        await list([a.entryId, b.entryId]);

        expect(storageCalls).toBe(1);
    });
});
