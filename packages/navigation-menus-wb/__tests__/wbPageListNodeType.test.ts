import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createDecorator } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { NavigationNodeType } from "@webiny/navigation-menus/api/contracts/index.js";
import { ListPublishedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { EntryPersistenceError } from "@webiny/api-headless-cms/domain/contentEntry/errors.js";
import { CreatePageUseCase } from "@webiny/api-website-builder/features/pages/CreatePage/index.js";
import { PublishPageUseCase } from "@webiny/api-website-builder/features/pages/PublishPage/index.js";
import { ListLanguagesUseCase } from "@webiny/languages/exports/api/languages.js";
import { LanguagePersistenceError } from "@webiny/languages/api/domain/errors.js";
import { useHandler } from "./helpers/useHandler.js";
import { createLanguage } from "./helpers/createLanguage.js";

let storageCalls = 0;
let failPageRead = false;
let failLanguageRead = false;
let languageReads = 0;

class CountingListPublishedEntries implements ListPublishedEntriesUseCase.Interface {
    constructor(private readonly decoratee: ListPublishedEntriesUseCase.Interface) {}

    execute: ListPublishedEntriesUseCase.Interface["execute"] = (model, params) => {
        storageCalls++;
        if (failPageRead) {
            return Promise.resolve(
                Result.fail(new EntryPersistenceError(new Error("Storage down")))
            );
        }
        return this.decoratee.execute(model, params);
    };
}

class FailingListLanguages implements ListLanguagesUseCase.Interface {
    constructor(private readonly decoratee: ListLanguagesUseCase.Interface) {}

    execute: ListLanguagesUseCase.Interface["execute"] = () => {
        languageReads++;
        if (failLanguageRead) {
            return Promise.resolve(
                Result.fail(new LanguagePersistenceError(new Error("Languages down")))
            );
        }
        return this.decoratee.execute();
    };
}

const CountingDecorator = createDecorator({
    abstraction: ListPublishedEntriesUseCase,
    decorator: CountingListPublishedEntries,
    dependencies: []
});

const FailingLanguagesDecorator = createDecorator({
    abstraction: ListLanguagesUseCase,
    decorator: FailingListLanguages,
    dependencies: []
});

const createNode = (
    id: string,
    data: Record<string, unknown>,
    expandPlacement?: NavigationNodeType.Node["expandPlacement"]
): NavigationNodeType.Node => ({
    id,
    type: "wbPageList",
    data,
    expandPlacement,
    extensions: {},
    children: []
});

const nodeContext: NavigationNodeType.Context = {
    settings: () => ({ levels: [], value: () => undefined, source: () => undefined }),
    once: (_key, read) => read()
};

describe("wbPageList node type", () => {
    let context: ApiCoreContext;

    const getNodeType = (ctx: ApiCoreContext = context) => {
        const nodeType = ctx.container
            .resolveAll(NavigationNodeType)
            .find(item => item.type === "wbPageList");
        if (!nodeType) {
            throw new Error("wbPageList node type is not registered.");
        }
        return nodeType;
    };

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

    const publishPage = async (title: string, path: string, language?: string) => {
        const page = await createPage(title, path, language);
        const result = await context.container.resolve(PublishPageUseCase).execute({ id: page.id });
        if (result.isFail()) {
            throw result.error;
        }
        return page;
    };

    const delay = () => new Promise(resolve => setTimeout(resolve, 5));

    beforeEach(async () => {
        storageCalls = 0;
        failPageRead = false;
        failLanguageRead = false;
        languageReads = 0;
        context = await useHandler({
            legacyPlugins: [
                (container: Container) => {
                    container.registerDecorator(CountingDecorator);
                    container.registerDecorator(FailingLanguagesDecorator);
                }
            ]
        }).handler();
    });

    it("should describe itself", async () => {
        const nodeType = getNodeType();

        expect(nodeType.label).toBe("Page list");
        expect(nodeType.group).toBe("Website Builder");
        expect(nodeType.languageAware).toBe(true);
        expect(nodeType.expands).toBe(true);
        expect(nodeType.allowsChildren(createNode("n", {}))).toBe(false);
        expect(nodeType.watchIds(createNode("n", {}))).toEqual(["wbPages:any"]);
        expect(await nodeType.describe?.({})).toEqual({
            fields: [
                {
                    id: "path",
                    label: "Path",
                    valueType: "text",
                    operators: ["eq", "startsWith"],
                    sortable: false
                },
                {
                    id: "title",
                    label: "Title",
                    valueType: "text",
                    operators: ["eq", "contains"],
                    sortable: false
                },
                {
                    id: "folderId",
                    label: "Folder",
                    valueType: "text",
                    operators: ["eq"],
                    sortable: false
                },
                {
                    id: "publishedOn",
                    label: "Published on",
                    valueType: "date",
                    operators: [],
                    sortable: true
                }
            ],
            maxLimit: 100
        });
    });

    it("should require a title only for the children placement", () => {
        const nodeType = getNodeType();

        expect(nodeType.titleRequired(createNode("n", {}, "inline"))).toBe(false);
        expect(nodeType.titleRequired(createNode("n", {}, "children"))).toBe(true);
        expect(nodeType.titleRequired(createNode("n", {}))).toBe(true);
    });

    it("should resolve as live", async () => {
        const result = await getNodeType().resolve(
            [createNode("n1", {}), createNode("n2", {})],
            nodeContext
        );

        expect(result).toEqual([
            { nodeId: "n1", live: true },
            { nodeId: "n2", live: true }
        ]);
    });

    describe("dataSchema", () => {
        it("should accept a query and apply the defaults", () => {
            const parsed = getNodeType().dataSchema.safeParse({
                where: { path_startsWith: "/blog/" }
            });

            expect(parsed.success).toBe(true);
            expect(parsed.data).toEqual({
                where: { path_startsWith: "/blog/" },
                sort: ["publishedOn_DESC"],
                limit: 10
            });
        });

        it("should reject forbidden keys, depth 4 and a zero limit", () => {
            const { dataSchema } = getNodeType();

            expect(dataSchema.safeParse({ where: { wbyDeleted: false } }).success).toBe(false);
            expect(
                dataSchema.safeParse({ where: { OR: [{ location: { folderId: "x" } }] } }).success
            ).toBe(false);
            expect(
                dataSchema.safeParse({
                    where: { AND: [{ AND: [{ AND: [{ AND: [{ path: "/a" }] }] }] }] }
                }).success
            ).toBe(false);
            expect(dataSchema.safeParse({ limit: 0 }).success).toBe(false);
        });
    });

    describe("expand", () => {
        it("should list published pages of the menu language, newest first, capped by limit", async () => {
            await publishPage("Old", "/blog/old", "en");
            await delay();
            await publishPage("Mid", "/blog/mid", "en");
            await delay();
            await publishPage("New", "/blog/new", "en");
            await publishPage("Other", "/other", "en");
            await publishPage("Deutsch", "/blog/de", "de");

            const [expansion] = await getNodeType().expand!(
                [createNode("n1", { where: { path_startsWith: "/blog/" }, limit: 2 }, "inline")],
                { ...nodeContext, language: "en" }
            );

            expect(expansion.nodeId).toBe("n1");
            expect(expansion.error).toBeUndefined();
            expect(expansion.totalCount).toBe(3);
            expect(expansion.nodes.map(node => node.title)).toEqual(["New", "Mid"]);
            expect(expansion.nodes[0]).toEqual({
                key: expect.any(String),
                type: "wbPage",
                title: "New",
                url: "/blog/new",
                watchIds: []
            });
        });

        it("should use a default limit of 10 when the data has none", async () => {
            for (let index = 0; index < 11; index++) {
                // oxlint-disable-next-line no-await-in-loop -- test setup
                await publishPage(`Page ${index}`, `/p/${index}`);
            }

            const [expansion] = await getNodeType().expand!(
                [createNode("n1", { where: { path_startsWith: "/p/" } })],
                nodeContext
            );

            expect(expansion.nodes).toHaveLength(10);
        });

        it("should run one query per list node", async () => {
            await getNodeType().expand!(
                [createNode("n1", {}), createNode("n2", {}), createNode("n3", {})],
                nodeContext
            );

            expect(storageCalls).toBe(3);
        });

        it("should return a query error for stored data that no longer parses", async () => {
            const result = await getNodeType().expand!(
                [createNode("n1", { where: { wbyDeleted: true } })],
                nodeContext
            );

            expect(result).toEqual([
                {
                    nodeId: "n1",
                    nodes: [],
                    error: {
                        code: "operatorNotAllowed",
                        field: "where",
                        area: "conditions",
                        message: expect.any(String)
                    }
                }
            ]);
            expect(result[0]).not.toHaveProperty("totalCount");
            expect(storageCalls).toBe(0);
        });

        it("should report the failing field of stored data that no longer parses", async () => {
            const [expansion] = await getNodeType().expand!(
                [createNode("n1", { limit: 0 })],
                nodeContext
            );

            expect(expansion.error).toEqual({
                code: "operatorNotAllowed",
                field: "limit",
                area: "limit",
                message: expect.any(String)
            });
        });

        it("should report the order area for a stored sort that no longer parses", async () => {
            const [expansion] = await getNodeType().expand!(
                [createNode("n1", { sort: ["nope_ASC"] })],
                nodeContext
            );

            expect(expansion.error).toMatchObject({ field: "sort", area: "order" });
        });

        it("should throw when the page read fails", async () => {
            failPageRead = true;

            await expect(
                getNodeType().expand!([createNode("n1", {})], nodeContext)
            ).rejects.toThrow("Storage down");
        });
    });

    describe("mapToLanguage", () => {
        const mapPath = async (path_startsWith: string, language = "de") => {
            const [mapping] = await getNodeType().mapToLanguage!(
                [createNode("n1", { where: { path_startsWith }, limit: 5 })],
                language
            );
            return mapping.data;
        };

        beforeEach(async () => {
            await createLanguage(context, { name: "English", code: "en", isDefault: true });
            await createLanguage(context, { name: "German", code: "de" });
        });

        it("should replace the language code of a prefix", async () => {
            expect(await mapPath("/en/blog/")).toEqual({
                where: { path_startsWith: "/de/blog/" },
                limit: 5
            });
        });

        it("should prepend the language code to a path without one", async () => {
            expect(await mapPath("/blog/")).toEqual({
                where: { path_startsWith: "/de/blog/" },
                limit: 5
            });
        });

        it("should map the root to the bare language code", async () => {
            expect(await mapPath("/")).toEqual({ where: { path_startsWith: "/de" }, limit: 5 });
        });

        it("should rewrite path values nested in AND and OR and leave other values alone", async () => {
            const [mapping] = await getNodeType().mapToLanguage!(
                [
                    createNode("n1", {
                        where: {
                            AND: [
                                { path: "/en/about" },
                                { OR: [{ path_startsWith: "/en/news/" }, { title: "/en/x" }] }
                            ],
                            folderId: "abc"
                        }
                    })
                ],
                "de"
            );

            expect(mapping.data).toEqual({
                where: {
                    AND: [
                        { path: "/de/about" },
                        { OR: [{ path_startsWith: "/de/news/" }, { title: "/en/x" }] }
                    ],
                    folderId: "abc"
                }
            });
        });

        it("should drop the leading language code when mapping into the default language", async () => {
            expect(await mapPath("/de/blog/", "en")).toEqual({
                where: { path_startsWith: "/blog/" },
                limit: 5
            });
            expect(await mapPath("/de", "en")).toEqual({
                where: { path_startsWith: "/" },
                limit: 5
            });
            expect(await mapPath("/blog/", "en")).toEqual({
                where: { path_startsWith: "/blog/" },
                limit: 5
            });
            expect(await mapPath("/blog/", "de")).toEqual({
                where: { path_startsWith: "/de/blog/" },
                limit: 5
            });
        });

        it("should drop the language code in nested OR conditions for the default language", async () => {
            const [mapping] = await getNodeType().mapToLanguage!(
                [
                    createNode("n1", {
                        where: {
                            OR: [{ path_startsWith: "/de/news/" }, { AND: [{ path: "/de/about" }] }]
                        }
                    })
                ],
                "en"
            );
            expect(mapping.data).toEqual({
                where: { OR: [{ path_startsWith: "/news/" }, { AND: [{ path: "/about" }] }] }
            });
        });

        it("should prepend a second code when the first segment is a disabled language", async () => {
            const disabledContext = await useHandler().handler();
            await createLanguage(disabledContext, { name: "German", code: "de" });
            await createLanguage(disabledContext, { name: "French", code: "fr", enabled: false });

            const [mapping] = await getNodeType(disabledContext).mapToLanguage!(
                [createNode("n1", { where: { path_startsWith: "/fr/blog/" }, limit: 5 })],
                "de"
            );

            expect(mapping.data).toEqual({
                where: { path_startsWith: "/de/fr/blog/" },
                limit: 5
            });
        });

        it("should leave the data unchanged for a language that does not exist", async () => {
            expect(await mapPath("/en/blog/", "fr")).toEqual({
                where: { path_startsWith: "/en/blog/" },
                limit: 5
            });
        });

        it("should leave a value over 200 characters unchanged", async () => {
            const long = `/${"a".repeat(198)}/`;
            expect(await mapPath(long)).toEqual({ where: { path_startsWith: long }, limit: 5 });
        });

        it("should not read languages when no node has a path to rewrite", async () => {
            const result = await getNodeType().mapToLanguage!(
                [createNode("n1", {}), createNode("n2", { where: { title: "About" } })],
                "de"
            );
            const empty = await getNodeType().mapToLanguage!([], "de");

            expect(result.map(item => item.data)).toEqual([{}, { where: { title: "About" } }]);
            expect(empty).toEqual([]);
            expect(languageReads).toBe(0);
        });

        it("should read languages once for several nodes with paths", async () => {
            await getNodeType().mapToLanguage!(
                [
                    createNode("n1", { where: { path: "/a" } }),
                    createNode("n2", { where: { OR: [{ path_startsWith: "/b/" }] } })
                ],
                "de"
            );

            expect(languageReads).toBe(1);
        });

        it("should reject when the language read fails", async () => {
            failLanguageRead = true;

            await expect(mapPath("/blog/")).rejects.toThrow("Languages down");
        });
    });

    describe("without the languages feature", () => {
        it("should still build every node type and leave the data unchanged", async () => {
            const ctx = await useHandler({
                languages: false,
                legacyPlugins: [
                    (container: Container) => container.registerDecorator(CountingDecorator)
                ]
            }).handler();
            storageCalls = 0;

            expect(() => ctx.container.resolveAll(NavigationNodeType)).not.toThrow();

            const nodeType = getNodeType(ctx);
            const data = { where: { path_startsWith: "/blog/" } };
            const [mapping] = await nodeType.mapToLanguage!([createNode("n1", data)], "de");
            expect(mapping.data).toEqual(data);

            const [expansion] = await nodeType.expand!([createNode("n1", {})], nodeContext);
            expect(expansion.error).toBeUndefined();
            expect(expansion.nodes).toEqual([]);
            expect(storageCalls).toBe(1);
        });
    });
});
