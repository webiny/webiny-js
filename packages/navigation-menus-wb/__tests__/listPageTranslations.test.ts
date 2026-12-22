import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createDecorator } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { NavigationNodeType } from "@webiny/navigation-menus/api/contracts/index.js";
import { ListPublishedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { GetPublishedEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import { CreatePageUseCase } from "@webiny/api-website-builder/features/pages/CreatePage/index.js";
import { PublishPageUseCase } from "@webiny/api-website-builder/features/pages/PublishPage/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { CreatePageRevisionFromUseCase } from "@webiny/api-website-builder/features/pages/CreatePageRevisionFrom/index.js";
import { TranslatePageUseCase } from "@webiny/api-website-builder/features/pages/TranslatePage/index.js";
import { ListPageTranslationsUseCase } from "~/api/features/ListPageTranslations/abstractions/index.js";
import { useHandler } from "./helpers/useHandler.js";
import { createLanguage } from "./helpers/createLanguage.js";

let storageCalls = 0;
let lastLimit: number | undefined;
let warnings: unknown[][] = [];

const fakeLogger = {
    trace: () => {},
    debug: () => {},
    info: () => {},
    error: () => {},
    fatal: () => {},
    warn: (...args: unknown[]) => {
        warnings.push(args);
    }
};

class CountingListPublishedEntries implements ListPublishedEntriesUseCase.Interface {
    constructor(private readonly decoratee: ListPublishedEntriesUseCase.Interface) {}

    execute: ListPublishedEntriesUseCase.Interface["execute"] = (model, params) => {
        storageCalls++;
        lastLimit = params?.limit;
        return this.decoratee.execute(model, params);
    };
}

class CountingGetPublishedEntriesByIds implements GetPublishedEntriesByIdsRepository.Interface {
    constructor(private readonly decoratee: GetPublishedEntriesByIdsRepository.Interface) {}

    execute: GetPublishedEntriesByIdsRepository.Interface["execute"] = (model, ids) => {
        storageCalls++;
        return this.decoratee.execute(model, ids);
    };
}

const CountingListDecorator = createDecorator({
    abstraction: ListPublishedEntriesUseCase,
    decorator: CountingListPublishedEntries,
    dependencies: []
});

const CountingGetDecorator = createDecorator({
    abstraction: GetPublishedEntriesByIdsRepository,
    decorator: CountingGetPublishedEntriesByIds,
    dependencies: []
});

describe("ListPageTranslationsUseCase", () => {
    let context: ApiCoreContext;

    const createPage = async (title: string, path: string, language?: string) => {
        const result = await context.container.resolve(CreatePageUseCase).execute({
            properties: language ? { title, path, language } : { title, path },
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
    };

    const translate = async (pageId: string, languageCode: string) => {
        const result = await context.container.resolve(TranslatePageUseCase).execute({
            pageId,
            languageCode,
            folderId: `${languageCode}-folder`
        });
        if (result.isFail()) {
            throw result.error;
        }
        return result.value;
    };

    const list = async (rootEntryIds: string[], language: string) => {
        const result = await context.container
            .resolve(ListPageTranslationsUseCase)
            .execute({ rootEntryIds, language });
        if (result.isFail()) {
            throw result.error;
        }
        return result.value;
    };

    beforeEach(async () => {
        storageCalls = 0;
        lastLimit = undefined;
        warnings = [];
        context = await useHandler({
            legacyPlugins: [
                (container: Container) => {
                    container.registerDecorator(CountingListDecorator);
                    container.registerDecorator(CountingGetDecorator);
                    container.registerInstance(Logger, fakeLogger as unknown as Logger.Interface);
                }
            ]
        }).handler();
        await createLanguage(context, { name: "English", code: "en" });
        await createLanguage(context, { name: "German", code: "de" });
        await createLanguage(context, { name: "French", code: "fr" });
    });

    it("should find a published translation and skip a draft one", async () => {
        const root = await createPage("Page", "/page", "en");
        await publish(root.id);
        const de = await translate(root.id, "de");
        await publish(de.id);
        await translate(root.id, "fr");

        const german = await list([root.entryId], "de");
        const french = await list([root.entryId], "fr");

        expect(Object.keys(german)).toEqual([root.entryId]);
        expect(german[root.entryId]).toMatchObject({
            entryId: de.entryId,
            rootEntryId: root.entryId,
            language: "de"
        });
        expect(french).toEqual({});
    });

    it("should return the root itself for its own language", async () => {
        const root = await createPage("Page", "/page", "en");
        await publish(root.id);

        const english = await list([root.entryId], "en");

        expect(english[root.entryId]).toMatchObject({
            entryId: root.entryId,
            rootEntryId: root.entryId,
            language: "en"
        });
    });

    it("should not return a root without a language for any language", async () => {
        const root = await createPage("Page", "/page");
        await publish(root.id);

        expect(await list([root.entryId], "en")).toEqual({});
        expect(await list([root.entryId], "de")).toEqual({});
    });

    it("should return the most recently published of several translations", async () => {
        const root = await createPage("Page", "/page", "en");
        await publish(root.id);
        const first = await translate(root.id, "de");
        const second = await translate(root.id, "de");
        await publish(first.id);
        await new Promise(resolve => setTimeout(resolve, 20));
        await publish(second.id);
        await new Promise(resolve => setTimeout(resolve, 20));
        /*
         * Republishing the older translation makes it the most recently published one, while
         * `second` keeps the later first publish.
         */
        const revision = await context.container
            .resolve(CreatePageRevisionFromUseCase)
            .execute({ id: first.id });
        if (revision.isFail()) {
            throw revision.error;
        }
        await publish(revision.value.id);

        const german = await list([root.entryId], "de");

        expect(german[root.entryId].entryId).toBe(first.entryId);
    });

    it("should map several roots with two storage calls", async () => {
        const roots = [];
        for (const name of ["a", "b", "c"]) {
            const root = await createPage(name, `/${name}`, "en");
            await publish(root.id);
            const de = await translate(root.id, "de");
            await publish(de.id);
            roots.push({ root, de });
        }
        storageCalls = 0;

        const german = await list(
            roots.map(item => item.root.entryId),
            "de"
        );

        expect(storageCalls).toBe(2);
        expect(lastLimit).toBe(300);
        for (const { root, de } of roots) {
            expect(german[root.entryId].entryId).toBe(de.entryId);
        }
    });

    it("should cap the read limit and log a warning above the cap", async () => {
        const rootEntryIds = Array.from({ length: 11 }, (_, index) => `missing-${index}`);

        const result = await list(rootEntryIds, "de");

        expect(result).toEqual({});
        expect(lastLimit).toBe(1000);
        expect(warnings).toHaveLength(1);
    });

    it("should make no storage call for no roots", async () => {
        storageCalls = 0;

        expect(await list([], "de")).toEqual({});
        expect(storageCalls).toBe(0);
    });

    describe("mapToLanguage", () => {
        const getNodeType = () => {
            const nodeType = context.container
                .resolveAll(NavigationNodeType)
                .find(item => item.type === "wbPage");
            if (!nodeType?.mapToLanguage) {
                throw new Error("wbPage mapToLanguage is not available.");
            }
            return nodeType.mapToLanguage.bind(nodeType);
        };

        const node = (id: string, entryId: string, rootEntryId: string) => ({
            id,
            type: "wbPage",
            data: { entryId, rootEntryId },
            extensions: {},
            children: []
        });

        it("should map a node that points at a translation to the root for the root language", async () => {
            const root = await createPage("Page", "/page", "en");
            await publish(root.id);
            const de = await translate(root.id, "de");
            await publish(de.id);

            const mapped = await getNodeType()([node("n1", de.entryId, root.entryId)], "en");

            expect(mapped).toEqual([
                {
                    nodeId: "n1",
                    data: { entryId: root.entryId, rootEntryId: root.entryId },
                    title: "Page"
                }
            ]);
        });

        it("should map a node that points at the root to a translation", async () => {
            const root = await createPage("Page", "/page", "en");
            await publish(root.id);
            const de = await translate(root.id, "de");
            await publish(de.id);

            const mapped = await getNodeType()([node("n1", root.entryId, root.entryId)], "de");

            expect(mapped).toEqual([
                {
                    nodeId: "n1",
                    data: { entryId: de.entryId, rootEntryId: root.entryId },
                    title: "Page"
                }
            ]);
        });

        it("should map to null data when there is no version in the language", async () => {
            const root = await createPage("Page", "/page", "en");
            await publish(root.id);

            const mapped = await getNodeType()([node("n1", root.entryId, root.entryId)], "fr");

            expect(mapped).toEqual([{ nodeId: "n1", data: null }]);
        });

        it("should map a node with invalid data to null without reading storage for it", async () => {
            const invalid = { ...node("n1", "x", "y"), data: { entryId: "x" } };
            storageCalls = 0;

            const mapped = await getNodeType()([invalid], "de");

            expect(mapped).toEqual([{ nodeId: "n1", data: null }]);
            expect(storageCalls).toBe(0);
        });

        it("should map several nodes with two storage calls", async () => {
            const pairs = [];
            for (const name of ["a", "b"]) {
                const root = await createPage(name, `/${name}`, "en");
                await publish(root.id);
                const de = await translate(root.id, "de");
                await publish(de.id);
                pairs.push({ root, de });
            }
            storageCalls = 0;

            const mapped = await getNodeType()(
                pairs.map(({ root, de }) => node(`n-${root.entryId}`, de.entryId, root.entryId)),
                "en"
            );

            expect(storageCalls).toBe(2);
            expect(mapped.map(item => item.data?.entryId)).toEqual(
                pairs.map(({ root }) => root.entryId)
            );
        });
    });
});
