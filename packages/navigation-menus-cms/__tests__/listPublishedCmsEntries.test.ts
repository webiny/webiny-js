import type { Container } from "@webiny/di";
import { createDecorator } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { ListPublishedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { EntryPersistenceError } from "@webiny/api-headless-cms/domain/contentEntry/errors.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { MoveEntryToBinUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { CmsNavigationEntriesError } from "~/api/domain/errors.js";
import { PRIVATE_TEST_MODEL_ID } from "./helpers/PrivateTestModel.js";
import { ListPublishedCmsEntriesUseCase } from "~/api/features/ListPublishedCmsEntries/abstractions/index.js";
import type { ListPublishedCmsEntriesInput } from "~/api/features/ListPublishedCmsEntries/abstractions/index.js";
import { createModels } from "./helpers/createModels.js";
import type { TestModels } from "./helpers/createModels.js";
import { createEntry } from "./helpers/createEntry.js";
import { useHandler } from "./helpers/useHandler.js";

type ListParams = Partial<ListPublishedCmsEntriesInput>;

let listCalls = 0;
let failList = false;
let throwList = false;

class CountingListPublishedEntries implements ListPublishedEntriesUseCase.Interface {
    constructor(private readonly decoratee: ListPublishedEntriesUseCase.Interface) {}

    async execute<T extends CmsEntryValues>(
        model: CmsModel,
        params?: ListPublishedEntriesUseCase.Params
    ) {
        listCalls++;
        if (throwList) {
            throw new Error("Storage threw");
        }
        if (failList) {
            return Result.fail(new EntryPersistenceError(new Error("Storage down")));
        }
        return this.decoratee.execute<T>(model, params);
    }
}

const CountingDecorator = createDecorator({
    abstraction: ListPublishedEntriesUseCase,
    decorator: CountingListPublishedEntries,
    dependencies: []
});

const wait = () => new Promise(resolve => setTimeout(resolve, 5));

describe("ListPublishedCmsEntriesUseCase", () => {
    let context: ApiCoreContext;
    let models: TestModels;
    let article: CmsModel;

    const listOutput = async (params: ListParams = {}) => {
        const result = await context.container.resolve(ListPublishedCmsEntriesUseCase).execute({
            model: article,
            sort: ["firstPublishedOn_DESC"],
            limit: 10,
            ...params
        });
        if (result.isFail()) {
            throw result.error;
        }
        return result.value;
    };

    const list = async (params: ListParams = {}) => {
        const output = await listOutput(params);
        return output.entries;
    };

    const titles = async (params: ListParams = {}) => {
        const entries = await list(params);
        return entries.map(entry => entry.values.title ?? null);
    };

    beforeEach(async () => {
        listCalls = 0;
        failList = false;
        throwList = false;
        const handler = useHandler({
            legacyPlugins: [
                (container: Container) => container.registerDecorator(CountingDecorator)
            ]
        });
        context = await handler.handler();
        models = await createModels(context.container);
        article = models.article;

        const container = context.container;
        const seed = [
            {
                title: "Alpha guide",
                slug: "alpha",
                summary: "A long summary about apples and pears",
                price: 10,
                featured: true,
                publishDate: "2026-01-10",
                category: "news",
                folderId: "folder-1"
            },
            {
                title: "Beta news",
                slug: "beta",
                summary: "Something about bananas",
                price: 20,
                featured: false,
                publishDate: "2026-02-10",
                category: "guide",
                folderId: "folder-2"
            },
            {
                title: "Gamma",
                slug: "gamma",
                price: 30,
                featured: false,
                publishDate: "2026-03-10",
                category: "news",
                folderId: "folder-1"
            },
            { slug: "delta", price: 40, featured: true, category: "guide" }
        ];
        for (const { folderId, ...values } of seed) {
            await createEntry(container, { model: article, values, publish: true, folderId });
            await wait();
        }
    });

    it("should list published entries newest first by default", async () => {
        expect(await titles()).toEqual([null, "Gamma", "Beta news", "Alpha guide"]);
    });

    it("should map the entry to a navigation entry", async () => {
        const [entry] = await list({ limit: 1 });
        expect(entry).toMatchObject({ modelId: "article", values: { slug: "delta" } });
        expect(entry.firstPublishedOn).toBeTruthy();
    });

    it("should filter by price_gte", async () => {
        expect(await titles({ where: { price_gte: 20 }, sort: ["price_ASC"] })).toEqual([
            "Beta news",
            "Gamma",
            null
        ]);
    });

    it("should filter by title_contains", async () => {
        expect(await titles({ where: { title_contains: "a" }, sort: ["slug_ASC"] })).toEqual([
            "Alpha guide",
            "Beta news",
            "Gamma"
        ]);
    });

    it("should filter by category_in", async () => {
        expect(await titles({ where: { category_in: ["guide"] }, sort: ["slug_ASC"] })).toEqual([
            "Beta news",
            null
        ]);
    });

    it("should filter by a boolean equality", async () => {
        expect(await titles({ where: { featured: true }, sort: ["slug_ASC"] })).toEqual([
            "Alpha guide",
            null
        ]);
    });

    it("should filter by publishDate_gte", async () => {
        expect(
            await titles({ where: { publishDate_gte: "2026-02-10" }, sort: ["slug_ASC"] })
        ).toEqual(["Beta news", "Gamma"]);
    });

    it("should filter long text by summary_contains", async () => {
        expect(await titles({ where: { summary_contains: "apples" } })).toEqual(["Alpha guide"]);
    });

    it("should filter by slug_startsWith", async () => {
        expect(await titles({ where: { slug_startsWith: "ga" } })).toEqual(["Gamma"]);
    });

    it("should filter by title_not_contains", async () => {
        const result = await titles({
            where: { title_not_contains: "Alpha" },
            sort: ["slug_ASC"]
        });
        expect(result).toEqual(["Beta news", null, "Gamma"]);
    });

    it("should filter by category_not_in", async () => {
        expect(await titles({ where: { category_not_in: ["guide"] }, sort: ["slug_ASC"] })).toEqual(
            ["Alpha guide", "Gamma"]
        );
    });

    it("should filter by price_between", async () => {
        expect(await titles({ where: { price_between: [15, 35] }, sort: ["price_ASC"] })).toEqual([
            "Beta news",
            "Gamma"
        ]);
    });

    it("should filter by featured_not", async () => {
        expect(await titles({ where: { featured_not: true }, sort: ["slug_ASC"] })).toEqual([
            "Beta news",
            "Gamma"
        ]);
    });

    it.each([
        ["publishDate", ["Beta news"]],
        ["publishDate_not", ["Alpha guide", "Epsilon", "Gamma"]],
        ["publishDate_lt", ["Alpha guide"]],
        ["publishDate_lte", ["Alpha guide", "Beta news"]],
        ["publishDate_gt", ["Epsilon", "Gamma"]],
        ["publishDate_gte", ["Beta news", "Epsilon", "Gamma"]]
    ])("should filter the date-only field by %s with a day", async (key, expected) => {
        // The day after the tested day, so the upper bound is checked on real storage.
        await createEntry(context.container, {
            model: article,
            values: { title: "Epsilon", slug: "epsilon", publishDate: "2026-02-11" },
            publish: true
        });
        expect(await titles({ where: { [key]: "2026-02-10" }, sort: ["slug_ASC"] })).toEqual(
            expected
        );
    });

    it("should filter by title null", async () => {
        const entries = await list({ where: { title: null } });
        expect(entries.map(entry => entry.values.slug)).toEqual(["delta"]);
    });

    it("should filter by the exact folder", async () => {
        expect(await titles({ where: { folderId: "folder-1" }, sort: ["slug_ASC"] })).toEqual([
            "Alpha guide",
            "Gamma"
        ]);
    });

    it("should filter by the folder inside OR", async () => {
        const result = await titles({
            where: { OR: [{ folderId: "folder-2" }, { slug: "gamma" }] },
            sort: ["slug_ASC"]
        });
        expect(result).toEqual(["Beta news", "Gamma"]);
    });

    it("should combine AND conditions", async () => {
        const result = await titles({
            where: { AND: [{ folderId: "folder-1" }, { price_gt: 10 }] }
        });
        expect(result).toEqual(["Gamma"]);
    });

    it("should sort by slug_ASC", async () => {
        const entries = await list({ sort: ["slug_ASC"] });
        expect(entries.map(entry => entry.values.slug)).toEqual([
            "alpha",
            "beta",
            "delta",
            "gamma"
        ]);
    });

    it("should apply the limit", async () => {
        expect(await titles({ limit: 2 })).toEqual([null, "Gamma"]);
    });

    it("should report the match count beyond the limit", async () => {
        await createEntry(context.container, {
            model: article,
            values: { title: "Epsilon", slug: "epsilon", price: 50, featured: false },
            publish: true
        });

        const output = await listOutput({ limit: 2 });

        expect(output.entries).toHaveLength(2);
        expect(output.totalCount).toBe(5);
    });

    it("should exclude drafts and binned entries", async () => {
        await createEntry(context.container, {
            model: article,
            values: { title: "Draft", slug: "draft" }
        });
        const binned = await createEntry(context.container, {
            model: article,
            values: { title: "Binned", slug: "binned" },
            publish: true
        });
        const moved = await context.container
            .resolve(MoveEntryToBinUseCase)
            .execute(article, binned.id);
        if (moved.isFail()) {
            throw moved.error;
        }

        const entries = await list({ sort: ["slug_ASC"] });
        expect(entries.map(entry => entry.values.slug)).toEqual([
            "alpha",
            "beta",
            "delta",
            "gamma"
        ]);
    });

    it("should read nothing for a private model", async () => {
        const result = await context.container
            .resolve(GetModelUseCase)
            .execute(PRIVATE_TEST_MODEL_ID);
        if (result.isFail()) {
            throw result.error;
        }
        await createEntry(context.container, {
            model: result.value,
            values: { title: "Secret" },
            publish: true
        });
        listCalls = 0;

        expect(await list({ model: result.value })).toEqual([]);
        expect(listCalls).toBe(0);
    });

    it("should read nothing for a model without publishing", async () => {
        expect(await list({ model: models.draftOnly })).toEqual([]);
        expect(listCalls).toBe(0);
    });

    it("should return an error when the read fails", async () => {
        failList = true;
        const result = await context.container.resolve(ListPublishedCmsEntriesUseCase).execute({
            model: article,
            sort: ["firstPublishedOn_DESC"],
            limit: 10
        });
        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(CmsNavigationEntriesError);
    });

    it("should return an error when the read throws", async () => {
        throwList = true;
        const result = await context.container.resolve(ListPublishedCmsEntriesUseCase).execute({
            model: article,
            sort: ["firstPublishedOn_DESC"],
            limit: 10
        });
        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(CmsNavigationEntriesError);
    });
});
