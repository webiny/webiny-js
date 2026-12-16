import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createDecorator } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { GetPublishedEntriesByIdsUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import { MoveEntryToBinUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { UnpublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UnpublishEntry/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { EntryPersistenceError } from "@webiny/api-headless-cms/domain/contentEntry/errors.js";
import { CmsNavigationEntriesError } from "~/api/domain/errors.js";
import { ListPublishedCmsEntriesByIdsUseCase } from "~/api/features/ListPublishedCmsEntriesByIds/abstractions/index.js";
import { createModels } from "./helpers/createModels.js";
import type { TestModels } from "./helpers/createModels.js";
import { createEntry } from "./helpers/createEntry.js";
import { PRIVATE_TEST_MODEL_ID } from "./helpers/PrivateTestModel.js";
import { useHandler } from "./helpers/useHandler.js";

let storageCalls = 0;
let failStorage = false;
let leakProductEntry = false;
let throwStorage = false;

class CountingGetPublishedEntriesByIds implements GetPublishedEntriesByIdsUseCase.Interface {
    constructor(private readonly decoratee: GetPublishedEntriesByIdsUseCase.Interface) {}

    async execute<T extends CmsEntryValues>(model: CmsModel, ids: string[]) {
        storageCalls++;
        if (throwStorage) {
            throw new Error("Storage threw");
        }
        if (failStorage) {
            return Result.fail(new EntryPersistenceError(new Error("Storage down")));
        }
        const result = await this.decoratee.execute<T>(model, ids);
        if (leakProductEntry && model.modelId === "article" && result.isOk()) {
            // Simulates a storage that returns an entry of another model.
            const leaked = result.value.map(entry => ({ ...entry, modelId: "product" }));
            return Result.ok(leaked);
        }
        return result;
    }
}

const CountingDecorator = createDecorator({
    abstraction: GetPublishedEntriesByIdsUseCase,
    decorator: CountingGetPublishedEntriesByIds,
    dependencies: []
});

describe("ListPublishedCmsEntriesByIdsUseCase", () => {
    let context: ApiCoreContext;
    let models: TestModels;

    const privateModel = async () => {
        const result = await context.container
            .resolve(GetModelUseCase)
            .execute(PRIVATE_TEST_MODEL_ID);
        if (result.isFail()) {
            throw result.error;
        }
        return result.value;
    };

    const list = async (
        requests: Parameters<ListPublishedCmsEntriesByIdsUseCase.Interface["execute"]>[0]
    ) => {
        const result = await context.container
            .resolve(ListPublishedCmsEntriesByIdsUseCase)
            .execute(requests);
        if (result.isFail()) {
            throw result.error;
        }
        return result.value;
    };

    beforeEach(async () => {
        storageCalls = 0;
        failStorage = false;
        leakProductEntry = false;
        throwStorage = false;
        context = await useHandler({
            legacyPlugins: [
                (container: Container) => container.registerDecorator(CountingDecorator)
            ]
        }).handler();
        models = await createModels(context.container);
    });

    it("should return published entries of several models with values and dates", async () => {
        const article = await createEntry(context.container, {
            model: models.article,
            values: { title: "Hello", slug: "hello" },
            publish: true
        });
        const product = await createEntry(context.container, {
            model: models.product,
            values: { name: "Shoe", slug: "shoe" },
            publish: true
        });

        const entries = await list([
            { model: models.article, entryIds: [article.entryId] },
            { model: models.product, entryIds: [product.entryId] }
        ]);

        expect(entries).toHaveLength(2);
        const byModel = Object.fromEntries(entries.map(entry => [entry.modelId, entry]));
        expect(byModel.article).toMatchObject({
            id: article.id,
            entryId: article.entryId,
            values: { title: "Hello", slug: "hello" }
        });
        expect(byModel.product).toMatchObject({
            id: product.id,
            entryId: product.entryId,
            values: { name: "Shoe", slug: "shoe" }
        });
        expect(typeof byModel.article.createdOn).toBe("string");
        expect(typeof byModel.article.firstPublishedOn).toBe("string");
        expect(typeof byModel.article.lastPublishedOn).toBe("string");
    });

    it("should skip draft-only, unpublished and binned entries", async () => {
        const published = await createEntry(context.container, {
            model: models.article,
            values: { title: "Published", slug: "published" },
            publish: true
        });
        const draft = await createEntry(context.container, {
            model: models.article,
            values: { title: "Draft", slug: "draft" }
        });
        const unpublished = await createEntry(context.container, {
            model: models.article,
            values: { title: "Unpublished", slug: "unpublished" },
            publish: true
        });
        const unpublish = await context.container
            .resolve(UnpublishEntryUseCase)
            .execute(models.article, unpublished.id);
        if (unpublish.isFail()) {
            throw unpublish.error;
        }
        const binned = await createEntry(context.container, {
            model: models.article,
            values: { title: "Binned", slug: "binned" },
            publish: true
        });
        const bin = await context.container
            .resolve(MoveEntryToBinUseCase)
            .execute(models.article, binned.id);
        if (bin.isFail()) {
            throw bin.error;
        }

        const entries = await list([
            {
                model: models.article,
                entryIds: [published.entryId, draft.entryId, unpublished.entryId, binned.entryId]
            }
        ]);

        expect(entries.map(entry => entry.entryId)).toEqual([published.entryId]);
    });

    it("should return nothing for an entry id that belongs to another model", async () => {
        const product = await createEntry(context.container, {
            model: models.product,
            values: { name: "Shoe", slug: "shoe" },
            publish: true
        });

        const entries = await list([{ model: models.article, entryIds: [product.entryId] }]);

        expect(entries).toEqual([]);
    });

    it("should return nothing for an entry of a private model requested under another model", async () => {
        const model = await privateModel();
        const entry = await createEntry(context.container, {
            model,
            values: { title: "Secret" },
            publish: true
        });

        const entries = await list([{ model: models.article, entryIds: [entry.entryId] }]);

        expect(entries).toEqual([]);
    });

    it("should drop a returned entry whose model differs from the requested model", async () => {
        const article = await createEntry(context.container, {
            model: models.article,
            values: { title: "Hello", slug: "hello" },
            publish: true
        });
        leakProductEntry = true;

        const entries = await list([{ model: models.article, entryIds: [article.entryId] }]);

        expect(entries).toEqual([]);
        expect(storageCalls).toBe(1);
    });

    it("should make one storage call per model and none for empty input", async () => {
        const article = await createEntry(context.container, {
            model: models.article,
            values: { title: "Hello", slug: "hello" },
            publish: true
        });
        const article2 = await createEntry(context.container, {
            model: models.article,
            values: { title: "Hello 2", slug: "hello-2" },
            publish: true
        });
        const product = await createEntry(context.container, {
            model: models.product,
            values: { name: "Shoe", slug: "shoe" },
            publish: true
        });
        storageCalls = 0;

        await list([
            { model: models.article, entryIds: [article.entryId, article2.entryId] },
            { model: models.product, entryIds: [product.entryId] }
        ]);
        expect(storageCalls).toBe(2);

        storageCalls = 0;
        expect(await list([])).toEqual([]);
        expect(await list([{ model: models.article, entryIds: [] }])).toEqual([]);
        expect(storageCalls).toBe(0);
    });

    it("should return entries for an identity without CMS permissions", async () => {
        const article = await createEntry(context.container, {
            model: models.article,
            values: { title: "Hello", slug: "hello" },
            publish: true
        });
        const limited = await useHandler({
            identity: { id: "limited", type: "admin", displayName: "Limited" },
            permissions: []
        }).handler();

        const result = await limited.container
            .resolve(ListPublishedCmsEntriesByIdsUseCase)
            .execute([{ model: models.article, entryIds: [article.entryId] }]);

        expect(result.isOk()).toBe(true);
        expect(result.value).toHaveLength(1);
        expect(result.value?.[0].values.title).toBe("Hello");
    });

    it("should return an error Result when the storage read fails", async () => {
        const article = await createEntry(context.container, {
            model: models.article,
            values: { title: "Hello", slug: "hello" },
            publish: true
        });
        failStorage = true;

        const result = await context.container
            .resolve(ListPublishedCmsEntriesByIdsUseCase)
            .execute([{ model: models.article, entryIds: [article.entryId] }]);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(CmsNavigationEntriesError);
        expect(result.error?.message).toBe("Storage down");
    });

    it("should return an error Result when the storage read throws", async () => {
        const article = await createEntry(context.container, {
            model: models.article,
            values: { title: "Hello", slug: "hello" },
            publish: true
        });
        throwStorage = true;

        const result = await context.container
            .resolve(ListPublishedCmsEntriesByIdsUseCase)
            .execute([{ model: models.article, entryIds: [article.entryId] }]);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(CmsNavigationEntriesError);
        expect(result.error?.message).toBe("Storage threw");
    });

    it("should not read a private or non-eligible model", async () => {
        const entry = await createEntry(context.container, {
            model: await privateModel(),
            values: { title: "Secret" },
            publish: true
        });
        storageCalls = 0;

        const entries = await list([
            { model: await privateModel(), entryIds: [entry.entryId] },
            { model: models.draftOnly, entryIds: ["any-id"] },
            { model: models.siteConfig, entryIds: ["any-id"] }
        ]);

        expect(entries).toEqual([]);
        expect(storageCalls).toBe(0);
    });
});
