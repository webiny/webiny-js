import { beforeEach, describe, expect, it } from "vitest";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { MoveEntryToBinUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { ListPublishedCmsEntriesUseCase } from "~/api/features/ListPublishedCmsEntries/abstractions.js";
import type { ListPublishedCmsEntriesInput } from "~/api/features/ListPublishedCmsEntries/abstractions.js";
import { createModels } from "./helpers/createModels.js";
import type { TestModels } from "./helpers/createModels.js";
import { createEntry } from "./helpers/createEntry.js";
import { useHandler } from "./helpers/useHandler.js";

type ListParams = Partial<Omit<ListPublishedCmsEntriesInput, "model">>;

const wait = () => new Promise(resolve => setTimeout(resolve, 5));

describe("ListPublishedCmsEntriesUseCase", () => {
    let context: ApiCoreContext;
    let models: TestModels;
    let article: CmsModel;

    const list = async (params: ListParams = {}) => {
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

    const titles = async (params: ListParams = {}) => {
        const entries = await list(params);
        return entries.map(entry => entry.values.title ?? null);
    };

    beforeEach(async () => {
        const handler = useHandler();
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
        expect(result).not.toContain("Alpha guide");
        expect(result).toContain("Beta news");
        expect(result).toContain("Gamma");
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

    it("should filter by a date equality on the stored ISO value", async () => {
        expect(await titles({ where: { publishDate: "2026-02-10T00:00:00.000Z" } })).toEqual([
            "Beta news"
        ]);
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
});
