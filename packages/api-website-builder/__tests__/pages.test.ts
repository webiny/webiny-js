import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { useHandler } from "./utils/useHandler.js";
import { pageMocks } from "./mocks/page.mock.js";
import type { Container } from "@webiny/di";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { until } from "@webiny/api/testing/until.js";
import { CreatePageUseCase } from "~/features/pages/CreatePage/index.js";
import { PageAfterCreateEventHandler } from "~/features/pages/CreatePage/index.js";
import { PageBeforeCreateEventHandler } from "~/features/pages/CreatePage/index.js";
import { UpdatePageUseCase } from "~/features/pages/UpdatePage/index.js";
import { UpdatePageRevisionDescriptionUseCase } from "~/features/pages/UpdatePageRevisionDescription/index.js";
import { GetPageByIdUseCase } from "~/features/pages/GetPageById/index.js";
import { GetPageByPathUseCase } from "~/features/pages/GetPageByPath/index.js";
import { ListPagesUseCase } from "~/features/pages/ListPages/index.js";
import { PublishPageUseCase } from "~/features/pages/PublishPage/index.js";
import { UnpublishPageUseCase } from "~/features/pages/UnpublishPage/index.js";
import { DuplicatePageUseCase } from "~/features/pages/DuplicatePage/index.js";
import { DuplicatePageRepository } from "~/features/pages/DuplicatePage/index.js";
import { PageAfterDuplicateEventHandler } from "~/features/pages/DuplicatePage/index.js";
import { PageBeforeDuplicateEventHandler } from "~/features/pages/DuplicatePage/index.js";
import { EntryAfterCreateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry";
import { EntryBeforeCreateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry";
import { EntryBeforeUpdateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry";
import { CreatePageRevisionFromUseCase } from "~/features/pages/CreatePageRevisionFrom/index.js";
import { GetPageRevisionsUseCase } from "~/features/pages/GetPageRevisions/index.js";
import { DeletePageUseCase } from "~/features/pages/DeletePage/index.js";
import { PageAfterDeleteEventHandler } from "~/features/pages/DeletePage/index.js";
import { TrashPageUseCase } from "~/features/pages/TrashPage/index.js";
import { RestorePageUseCase } from "~/features/pages/RestorePage/index.js";
import { GetDeletedPageByIdUseCase } from "~/features/pages/GetDeletedPageById/index.js";

describe("Pages Use Cases (Authorized)", () => {
    let context: ApiCoreContext;

    beforeEach(async () => {
        const handler = useHandler({});
        context = await handler.handler();
    });

    it("should create a page", async () => {
        const createPage = context.container.resolve(CreatePageUseCase);
        const result = await createPage.execute(pageMocks.pageA);

        if (result.isFail()) {
            throw result.error;
        }

        const page = result.value;

        expect(page).toMatchObject({
            id: expect.any(String),
            entryId: expect.any(String),
            version: 1,
            status: "draft",
            locked: false,
            ...pageMocks.pageA
        });
    });

    it("should update a page", async () => {
        const createPage = context.container.resolve(CreatePageUseCase);
        const createResult = await createPage.execute(pageMocks.pageA);

        if (createResult.isFail()) {
            throw createResult.error;
        }

        const page = createResult.value;

        const updatedData = {
            properties: {
                title: "Updated Title",
                path: "/updated-path"
            }
        };

        const updatePage = context.container.resolve(UpdatePageUseCase);
        const updateResult = await updatePage.execute(page.id, updatedData);

        if (updateResult.isFail()) {
            throw updateResult.error;
        }

        const updatedPage = updateResult.value;

        expect(updatedPage).toMatchObject({
            id: page.id,
            ...updatedData
        });
    });

    it("should get page by id", async () => {
        const createPage = context.container.resolve(CreatePageUseCase);
        const createResult = await createPage.execute(pageMocks.pageA);

        if (createResult.isFail()) {
            throw createResult.error;
        }

        const page = createResult.value;

        const getPageById = context.container.resolve(GetPageByIdUseCase);

        const fetchedPage = await until(
            async () => {
                const result = await getPageById.execute(page.id);
                return result.isOk() ? result.value : null;
            },
            (result: any) => result !== null
        );

        expect(fetchedPage).toMatchObject(page);
    });

    it("should get page by path", async () => {
        const createPage = context.container.resolve(CreatePageUseCase);
        const createResult = await createPage.execute(pageMocks.pageA);

        if (createResult.isFail()) {
            throw createResult.error;
        }

        const page = createResult.value;

        const publishPage = context.container.resolve(PublishPageUseCase);
        const publishResult = await publishPage.execute({ id: page.id });

        if (publishResult.isFail()) {
            throw publishResult.error;
        }

        const getPageByPath = context.container.resolve(GetPageByPathUseCase);
        const getResult = await getPageByPath.execute(pageMocks.pageA.properties.path);

        if (getResult.isFail()) {
            throw getResult.error;
        }

        const fetchedPage = getResult.value;

        expect(fetchedPage).toBeDefined();
        expect(fetchedPage.properties.title).toBe(pageMocks.pageA.properties.title);
    });

    it("should list pages", async () => {
        const createPage = context.container.resolve(CreatePageUseCase);
        await createPage.execute(pageMocks.pageA);
        await createPage.execute(pageMocks.pageB);
        await createPage.execute(pageMocks.pageC);

        const listPages = context.container.resolve(ListPagesUseCase);

        const result = await until(
            async () => {
                const listResult = await listPages.execute({
                    where: {},
                    limit: 100,
                    after: null,
                    sort: []
                });
                return listResult.isOk() ? listResult.value : { pages: [], meta: {} };
            },
            (result: any) => result.pages.length === 3
        );

        const { pages, meta } = result;

        expect(pages).toHaveLength(3);
        expect(meta).toMatchObject({
            hasMoreItems: false,
            totalCount: 3
        });
    });

    it("should publish a page", async () => {
        const createPage = context.container.resolve(CreatePageUseCase);
        const createResult = await createPage.execute(pageMocks.pageA);

        if (createResult.isFail()) {
            throw createResult.error;
        }

        const page = createResult.value;

        const publishPage = context.container.resolve(PublishPageUseCase);
        const publishResult = await publishPage.execute({ id: page.id });

        if (publishResult.isFail()) {
            throw publishResult.error;
        }

        const publishedPage = publishResult.value;

        expect(publishedPage).toMatchObject({
            id: page.id,
            status: "published",
            locked: true
        });
    });

    it("should unpublish a page", async () => {
        const createPage = context.container.resolve(CreatePageUseCase);
        const createResult = await createPage.execute(pageMocks.pageA);

        if (createResult.isFail()) {
            throw createResult.error;
        }

        const page = createResult.value;

        const publishPage = context.container.resolve(PublishPageUseCase);
        await publishPage.execute({ id: page.id });

        const unpublishPage = context.container.resolve(UnpublishPageUseCase);
        const unpublishResult = await unpublishPage.execute({ id: page.id });

        if (unpublishResult.isFail()) {
            throw unpublishResult.error;
        }

        const unpublishedPage = unpublishResult.value;

        expect(unpublishedPage).toMatchObject({
            id: page.id,
            status: "unpublished"
        });
    });

    it("should duplicate a page", async () => {
        const createPage = context.container.resolve(CreatePageUseCase);
        const createResult = await createPage.execute(pageMocks.pageA);

        if (createResult.isFail()) {
            throw createResult.error;
        }

        const page = createResult.value;

        const duplicatePage = context.container.resolve(DuplicatePageUseCase);
        const duplicateResult = await duplicatePage.execute({ id: page.id });

        if (duplicateResult.isFail()) {
            throw duplicateResult.error;
        }

        const duplicatedPage = duplicateResult.value;

        expect(duplicatedPage).toMatchObject({
            id: expect.any(String),
            entryId: expect.any(String),
            version: 1,
            status: "draft",
            locked: false
        });
        expect(duplicatedPage.id).not.toBe(page.id);
        expect(duplicatedPage.entryId).not.toBe(page.entryId);
    });

    it("should duplicate a page through the create flow, with a single write", async () => {
        const events: string[] = [];
        const track = (name: string) => ({
            async handle() {
                events.push(name);
            }
        });

        const handler = useHandler({
            legacyPlugins: [
                (container: Container) => {
                    container.registerFactory(PageBeforeDuplicateEventHandler, () =>
                        track("page.beforeDuplicate")
                    );
                    container.registerFactory(PageBeforeCreateEventHandler, () =>
                        track("page.beforeCreate")
                    );
                    container.registerFactory(EntryBeforeCreateEventHandler, () =>
                        track("entry.beforeCreate")
                    );
                    container.registerFactory(EntryAfterCreateEventHandler, () =>
                        track("entry.afterCreate")
                    );
                    container.registerFactory(EntryBeforeUpdateEventHandler, () =>
                        track("entry.beforeUpdate")
                    );
                    container.registerFactory(PageAfterCreateEventHandler, () =>
                        track("page.afterCreate")
                    );
                    container.registerFactory(PageAfterDuplicateEventHandler, () =>
                        track("page.afterDuplicate")
                    );
                }
            ]
        });
        const ctx = await handler.handler();

        const createResult = await ctx.container.resolve(CreatePageUseCase).execute({
            ...pageMocks.pageA,
            elements: [{ id: "element-1", type: "text" }]
        } as any);
        if (createResult.isFail()) {
            throw createResult.error;
        }
        const page = createResult.value;
        const originalSnapshot = structuredClone(page);

        events.length = 0;

        const duplicateResult = await ctx.container
            .resolve(DuplicatePageUseCase)
            .execute({ id: page.id });
        if (duplicateResult.isFail()) {
            throw duplicateResult.error;
        }
        const duplicatedPage = duplicateResult.value;

        /**
         * Only the page-level events fire. The Pages model is a private model with
         * `lifecycleEvents: false`, so the underlying CMS entry lifecycle events
         * (entry.beforeCreate / entry.afterCreate) are suppressed.
         */
        expect(events).toEqual([
            "page.beforeDuplicate",
            "page.beforeCreate",
            "page.afterCreate",
            "page.afterDuplicate"
        ]);

        expect(duplicatedPage).toMatchObject({
            version: 1,
            status: "draft",
            modifiedOn: null,
            location: page.location,
            elements: page.elements,
            properties: {
                title: "Copy of Page A",
                path: "/page-a-copy"
            }
        });

        // The original page data must not be touched by the duplication.
        expect(page).toEqual(originalSnapshot);
    });

    it("should duplicate a page with callback that mutates page data", async () => {
        const createPage = context.container.resolve(CreatePageUseCase);
        const createResult = await createPage.execute(pageMocks.pageA);

        if (createResult.isFail()) {
            throw createResult.error;
        }

        const page = createResult.value;

        const duplicatePageRepo = context.container.resolve(DuplicatePageRepository);
        const duplicateResult = await duplicatePageRepo.execute(
            { id: page.id },
            ({ duplicate }) => {
                duplicate.properties.path = "/de/about";
                duplicate.properties.title = "Über uns";
                duplicate.location.folderId = "custom-folder";
            }
        );

        if (duplicateResult.isFail()) {
            throw duplicateResult.error;
        }

        const duplicatedPage = duplicateResult.value;

        expect(duplicatedPage.properties.path).toBe("/de/about");
        expect(duplicatedPage.properties.title).toBe("Über uns");
        expect(duplicatedPage.location.folderId).toBe("custom-folder");
        expect(duplicatedPage.id).not.toBe(page.id);
    });

    it("should create revision from existing page", async () => {
        const createPage = context.container.resolve(CreatePageUseCase);
        const createResult = await createPage.execute(pageMocks.pageA);

        if (createResult.isFail()) {
            throw createResult.error;
        }

        const page = createResult.value;

        const publishPage = context.container.resolve(PublishPageUseCase);
        await publishPage.execute({ id: page.id });

        const createRevision = context.container.resolve(CreatePageRevisionFromUseCase);
        const revisionResult = await createRevision.execute({ id: page.id });

        if (revisionResult.isFail()) {
            throw revisionResult.error;
        }

        const newRevision = revisionResult.value;

        expect(newRevision).toMatchObject({
            entryId: page.entryId,
            version: 2,
            status: "draft",
            locked: false
        });
    });

    it("should get page revisions", async () => {
        const createPage = context.container.resolve(CreatePageUseCase);
        const createResult = await createPage.execute(pageMocks.pageA);

        if (createResult.isFail()) {
            throw createResult.error;
        }

        const page = createResult.value;

        const publishPage = context.container.resolve(PublishPageUseCase);
        await publishPage.execute({ id: page.id });

        const createRevision = context.container.resolve(CreatePageRevisionFromUseCase);
        await createRevision.execute({ id: page.id });

        const getRevisions = context.container.resolve(GetPageRevisionsUseCase);

        const revisions = await until(
            async () => {
                const result = await getRevisions.execute(page.entryId);
                return result.isOk() ? result.value : [];
            },
            (result: any) => result.length === 2
        );

        expect(revisions).toHaveLength(2);
        expect(revisions[0].version).toBe(1);
        expect(revisions[1].version).toBe(2);
    });

    it("should delete a page", async () => {
        const createPage = context.container.resolve(CreatePageUseCase);
        const createResult = await createPage.execute(pageMocks.pageA);

        if (createResult.isFail()) {
            throw createResult.error;
        }

        const page = createResult.value;

        // Not in the trash bin: deleted permanently all the same.
        const deletePage = context.container.resolve(DeletePageUseCase);
        const deleted = await deletePage.execute({ id: page.id });
        expect(deleted.isOk()).toBeTrue();

        // Wait for deletion to be indexed
        const getPageById = context.container.resolve(GetPageByIdUseCase);

        const fetchedPage = await until(
            async () => {
                const result = await getPageById.execute(page.id);
                return result.isFail() ? null : result.value;
            },
            (result: any) => result === null,
            { tries: 10 }
        );

        expect(fetchedPage).toBeNull();
    });

    it("should trash a page, not find it and then restore it", async () => {
        const createPage = context.container.resolve(CreatePageUseCase);
        const createResult = await createPage.execute(pageMocks.pageA);

        if (createResult.isFail()) {
            throw createResult.error;
        }

        const page = createResult.value;

        const trashPage = context.container.resolve(TrashPageUseCase);
        const trashed = await trashPage.execute({ id: page.id });

        expect(trashed.isOk()).toBeTrue();

        const getPageById = context.container.resolve(GetPageByIdUseCase);

        const fetchedPage = await getPageById.execute(page.id);

        expect(fetchedPage.isFail()).toBeTrue();

        const restorePage = context.container.resolve(RestorePageUseCase);
        const restored = await restorePage.execute({ id: page.id });

        expect(restored.isOk()).toBeTrue();

        const fetchedPageAfterRestore = await getPageById.execute(page.id);

        expect(fetchedPageAfterRestore.isOk()).toBeTrue();
        expect(fetchedPageAfterRestore.value).toMatchObject({
            id: page.id,
            deleted: false
        });
    });

    it("should trash a page, find it in trash and then delete it permanently", async () => {
        const createPage = context.container.resolve(CreatePageUseCase);
        const createResult = await createPage.execute(pageMocks.pageA);

        if (createResult.isFail()) {
            throw createResult.error;
        }

        const page = createResult.value;

        const trashPage = context.container.resolve(TrashPageUseCase);
        const trashed = await trashPage.execute({ id: page.id });

        expect(trashed.isOk()).toBeTrue();

        const getPageById = context.container.resolve(GetDeletedPageByIdUseCase);

        const fetchedPage = await getPageById.execute(page.id);

        expect(fetchedPage.isOk()).toBeTrue();
        expect(fetchedPage.value).toMatchObject({
            id: page.id,
            deleted: true
        });

        const deletePage = context.container.resolve(DeletePageUseCase);

        const deleted = await deletePage.execute({ id: page.id });

        expect(deleted.isOk()).toBeTrue();

        // regular get
        const getPageByIdAfterDelete = context.container.resolve(GetPageByIdUseCase);
        const resultGetAfterDelete = await getPageByIdAfterDelete.execute(page.id);
        expect(resultGetAfterDelete.isFail()).toBeTrue();
        // deleted get
        const getDeletedPageById = context.container.resolve(GetDeletedPageByIdUseCase);
        const resultGetDeletedAfterDelete = await getDeletedPageById.execute(page.id);
        expect(resultGetDeletedAfterDelete.isFail()).toBeTrue();
    });

    it("should delete a page permanently, trashed or not, with the delete events", async () => {
        const deletedEvents: string[] = [];
        const handler = useHandler({
            legacyPlugins: [
                (container: Container) => {
                    container.registerFactory(PageAfterDeleteEventHandler, () => ({
                        async handle(event: PageAfterDeleteEventHandler.Event) {
                            deletedEvents.push(event.payload.page.id);
                        }
                    }));
                }
            ]
        });
        const ctx = await handler.handler();
        const createPage = ctx.container.resolve(CreatePageUseCase);
        const deletePage = ctx.container.resolve(DeletePageUseCase);
        const getPageById = ctx.container.resolve(GetPageByIdUseCase);
        const getDeletedPageById = ctx.container.resolve(GetDeletedPageByIdUseCase);

        // A live page: never in the trash bin.
        const live = await createPage.execute(pageMocks.pageA);
        if (live.isFail()) {
            throw live.error;
        }
        const liveDeleted = await deletePage.execute({ id: live.value.id });
        expect(liveDeleted.isOk()).toBeTrue();
        expect((await getPageById.execute(live.value.id)).isFail()).toBeTrue();
        expect((await getDeletedPageById.execute(live.value.id)).isFail()).toBeTrue();

        // A trashed page.
        const trashed = await createPage.execute(pageMocks.pageB);
        if (trashed.isFail()) {
            throw trashed.error;
        }
        await ctx.container.resolve(TrashPageUseCase).execute({ id: trashed.value.id });
        const trashedDeleted = await deletePage.execute({ id: trashed.value.id });
        expect(trashedDeleted.isOk()).toBeTrue();
        expect((await getDeletedPageById.execute(trashed.value.id)).isFail()).toBeTrue();

        expect(deletedEvents).toEqual([live.value.id, trashed.value.id]);

        // Neither live nor trashed.
        const missing = await deletePage.execute({ id: live.value.id });
        expect(missing.isFail()).toBeTrue();
    });

    it("should update page revision description", async () => {
        const createPage = context.container.resolve(CreatePageUseCase);
        const createResult = await createPage.execute(pageMocks.pageA);

        if (createResult.isFail()) {
            throw createResult.error;
        }

        const page = createResult.value;

        const updateRevisionDescription = context.container.resolve(
            UpdatePageRevisionDescriptionUseCase
        );
        const newDescription = "Updated revision description";
        const updateResult = await updateRevisionDescription.execute(page.id, newDescription);

        if (updateResult.isFail()) {
            throw updateResult.error;
        }

        const updatedPage = updateResult.value;

        expect(updatedPage).toMatchObject({
            id: page.id,
            revisionDescription: newDescription
        });

        const revisions = await context.container
            .resolve(GetPageRevisionsUseCase)
            .execute(page.entryId);

        if (revisions.isFail()) {
            throw revisions.error;
        }

        const revision = revisions.value.find((rev: any) => rev.version === page.version);

        expect(revision).toBeDefined();
        expect(revision?.revisionDescription).toBe(newDescription);
    });
});
