import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { DomainError, Result } from "@webiny/feature/admin";
import type { ListNodePreview, ListPreviewNode } from "~/admin/domain/ListNodePreview.js";
import type { EditorNode, NodeKindResolver } from "~/admin/domain/menuTree/EditorNode.js";
import { toTreeNodes } from "~/admin/domain/menuTree/toTreeNodes.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions.js";
import { MAX_LIST_NODES } from "~/shared/menuTree.js";
import { GeneratedRowsPresenter as Abstraction, PREVIEW_ROWS } from "./abstractions.js";
import type { GeneratedRowsRefreshInput } from "./abstractions.js";
import { GeneratedRowsPresenter } from "./GeneratedRowsPresenter.js";

interface IDeferred<T> {
    promise: Promise<T>;
    resolve(value: T): void;
}

const node = (id: string, type: string, extra: Partial<EditorNode> = {}): EditorNode => ({
    id,
    type,
    title: id,
    data: {},
    extensions: {},
    children: [],
    ...extra
});

const kinds: NodeKindResolver = {
    isKnown: type => type !== "mystery",
    expands: type => type === "testList"
};

const previewNodes = (count: number, prefix = "row"): ListPreviewNode[] =>
    Array.from({ length: count }, (_, index) => ({
        key: `${prefix}-${index + 1}`,
        title: `${prefix} ${index + 1}`,
        url: `/${prefix}-${index + 1}`,
        reason: null
    }));

const preview = (
    nodeId: string,
    nodes: ListPreviewNode[],
    extra: Partial<ListNodePreview> = {}
): ListNodePreview => ({
    nodeId,
    nodes,
    totalCount: null,
    queryError: null,
    issues: [],
    ...extra
});

const deferred = <T>(): IDeferred<T> => {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>(done => {
        resolve = done;
    });
    return { promise, resolve };
};

/** news (list), about (group with the inline list "posts"). */
const createTree = (): EditorNode[] => [
    node("news", "testList"),
    node("about", "group", {
        children: [node("posts", "testList", { expandPlacement: "inline" })]
    })
];

const input = (
    tree: EditorNode[],
    overrides: Partial<GeneratedRowsRefreshInput> = {}
): GeneratedRowsRefreshInput => ({
    menuId: "main",
    tree,
    kinds,
    enabled: true,
    ...overrides
});

describe("GeneratedRowsPresenter", () => {
    let presenter: Abstraction.Interface;
    let previewListNodes: Mock;

    beforeEach(() => {
        vi.restoreAllMocks();
        const container = new Container();
        previewListNodes = vi.fn(async () => Result.ok([]));
        container.registerInstance(PreviewListNodesUseCase, {
            execute: previewListNodes
        } as unknown as PreviewListNodesUseCase.Interface);
        container.register(GeneratedRowsPresenter);
        presenter = container.resolve(Abstraction);
    });

    it("previews all list nodes of the tree with one call", async () => {
        previewListNodes.mockResolvedValue(
            Result.ok([preview("news", previewNodes(2)), preview("posts", previewNodes(1))])
        );

        await presenter.refresh(input(createTree()));

        expect(previewListNodes).toHaveBeenCalledTimes(1);
        const [menuId, nodes] = previewListNodes.mock.calls[0] as [string, EditorNode[]];
        expect(menuId).toBe("main");
        expect(nodes.map(item => item.id)).toEqual(["news", "posts"]);
        expect(Object.keys(presenter.vm.rows)).toEqual(["news", "posts"]);
    });

    it("makes no call for a tree without list nodes", async () => {
        await presenter.refresh(input([node("a", "group")]));

        expect(previewListNodes).not.toHaveBeenCalled();
        expect(presenter.vm.rows).toEqual({});
        expect(presenter.vm.generatedCount).toBe(0);
    });

    it("makes no call and shows no rows without edit permission", async () => {
        previewListNodes.mockResolvedValue(Result.ok([preview("news", previewNodes(3))]));
        await presenter.refresh(input(createTree()));

        await presenter.refresh(input(createTree(), { enabled: false }));

        expect(previewListNodes).toHaveBeenCalledTimes(1);
        expect(presenter.vm.rows).toEqual({});
        expect(presenter.vm.counts).toEqual({});
        expect(presenter.vm.generatedCount).toBe(0);
    });

    it("sends the first list nodes in display order over the list limit", async () => {
        const count = MAX_LIST_NODES + 2;
        const tree = Array.from({ length: count }, (_, index) => node(`list-${index}`, "testList"));
        previewListNodes.mockImplementation(async (_menuId: string, nodes: EditorNode[]) =>
            Result.ok(nodes.map(item => preview(item.id, previewNodes(1))))
        );

        await presenter.refresh(input(tree));

        expect(previewListNodes).toHaveBeenCalledTimes(1);
        const [, nodes] = previewListNodes.mock.calls[0] as [string, EditorNode[]];
        expect(nodes.map(item => item.id)).toEqual(
            tree.slice(0, MAX_LIST_NODES).map(item => item.id)
        );
        expect(Object.hasOwn(presenter.vm.rows, `list-${count - 2}`)).toBe(false);
        expect(Object.hasOwn(presenter.vm.rows, `list-${count - 1}`)).toBe(false);
        expect(Object.keys(presenter.vm.rows)).toHaveLength(MAX_LIST_NODES);
    });

    it("shows the first rows and a show-all count of the returned nodes, ignoring totalCount", async () => {
        previewListNodes.mockResolvedValue(
            Result.ok([preview("news", previewNodes(12), { totalCount: 500 })])
        );

        await presenter.refresh(input([node("news", "testList")]));

        const rows = presenter.vm.rows["news"];
        expect(rows.rows).toHaveLength(PREVIEW_ROWS);
        expect(rows.rows.map(row => row.key)).toEqual([
            "row-1",
            "row-2",
            "row-3",
            "row-4",
            "row-5"
        ]);
        expect(rows.rows[0]).toEqual({ key: "row-1", title: "row 1", url: "/row-1" });
        expect(rows.showAllCount).toBe(12);
        expect(presenter.vm.counts["news"]).toBe(12);
        expect(presenter.vm.generatedCount).toBe(12);
    });

    it("shows all returned rows after show all", async () => {
        previewListNodes.mockResolvedValue(Result.ok([preview("news", previewNodes(12))]));
        await presenter.refresh(input([node("news", "testList")]));

        presenter.showAll("news");

        expect(presenter.vm.rows["news"].rows).toHaveLength(12);
        expect(presenter.vm.rows["news"].showAllCount).toBeNull();
    });

    it("has no show-all row when every returned row is shown", async () => {
        previewListNodes.mockResolvedValue(
            Result.ok([preview("news", previewNodes(PREVIEW_ROWS))])
        );

        await presenter.refresh(input([node("news", "testList")]));

        expect(presenter.vm.rows["news"].showAllCount).toBeNull();
    });

    it("carries the placement of each list node", async () => {
        previewListNodes.mockResolvedValue(
            Result.ok([preview("news", previewNodes(2)), preview("posts", previewNodes(3))])
        );

        await presenter.refresh(input(createTree()));

        expect(presenter.vm.rows["news"].placement).toBe("children");
        expect(presenter.vm.rows["posts"].placement).toBe("inline");
    });

    it("sums the returned nodes of all list nodes", async () => {
        previewListNodes.mockResolvedValue(
            Result.ok([preview("news", previewNodes(12)), preview("posts", previewNodes(3))])
        );

        await presenter.refresh(input(createTree()));

        expect(presenter.vm.counts).toEqual({ news: 12, posts: 3 });
        expect(presenter.vm.generatedCount).toBe(15);
    });

    it("keeps the query error of a list node", async () => {
        const queryError = { code: "fieldRemoved", field: "Region", message: "Removed." };
        previewListNodes.mockResolvedValue(Result.ok([preview("news", [], { queryError })]));

        await presenter.refresh(input([node("news", "testList")]));

        expect(presenter.vm.queryErrors).toEqual({ news: queryError });
        expect(presenter.vm.rows["news"].rows).toEqual([]);
    });

    it("hides the generated rows when the toggle is off", async () => {
        const tree = [node("news", "testList")];
        previewListNodes.mockResolvedValue(Result.ok([preview("news", previewNodes(2))]));
        await presenter.refresh(input(tree));

        presenter.setShowGenerated(false);

        expect(presenter.vm.showGenerated).toBe(false);
        const dtos = toTreeNodes({
            tree,
            kinds,
            selectedId: null,
            generated: presenter.vm.rows,
            showGenerated: presenter.vm.showGenerated,
            filterIds: null
        });
        expect(dtos.map(dto => dto.id)).toEqual(["news"]);
    });

    it("shows no rows after a preview error", async () => {
        previewListNodes.mockResolvedValueOnce(Result.ok([preview("news", previewNodes(2))]));
        await presenter.refresh(input([node("news", "testList")]));
        previewListNodes.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "Network down." }))
        );

        await expect(presenter.refresh(input([node("news", "testList")]))).resolves.toBe(undefined);

        expect(presenter.vm.rows).toEqual({});
        expect(presenter.vm.loading).toBe(false);
    });

    it("is loading while the preview runs", async () => {
        const pending = deferred<Result<ListNodePreview[], DomainError>>();
        previewListNodes.mockReturnValue(pending.promise);

        const running = presenter.refresh(input([node("news", "testList")]));
        expect(presenter.vm.loading).toBe(true);
        pending.resolve(Result.ok([preview("news", previewNodes(1))]));
        await running;

        expect(presenter.vm.loading).toBe(false);
    });

    it("drops the result of a refresh a reset superseded", async () => {
        const pending = deferred<Result<ListNodePreview[], DomainError>>();
        previewListNodes.mockReturnValue(pending.promise);

        const running = presenter.refresh(input([node("news", "testList")]));
        presenter.reset();
        pending.resolve(Result.ok([preview("news", previewNodes(1))]));
        await running;

        expect(presenter.vm.rows).toEqual({});
    });

    it("clears rows, show all and the toggle on reset", async () => {
        previewListNodes.mockResolvedValue(
            Result.ok([
                preview("news", previewNodes(12), {
                    queryError: { code: "fieldRemoved", field: "Region", message: "Removed." }
                })
            ])
        );
        await presenter.refresh(input([node("news", "testList")]));
        presenter.showAll("news");
        presenter.setShowGenerated(false);

        presenter.reset();

        expect(presenter.vm).toEqual({
            rows: {},
            counts: {},
            queryErrors: {},
            generatedCount: 0,
            showGenerated: true,
            loading: false
        });
        await presenter.refresh(input([node("news", "testList")]));
        expect(presenter.vm.rows["news"].rows).toHaveLength(PREVIEW_ROWS);
    });

    describe("adopt and previewOf", () => {
        it("keeps each node's whole preview for previewOf", async () => {
            const news = preview("news", previewNodes(2), {
                totalCount: 40,
                issues: [{ path: "nodes.news.data.limit", code: "invalidData", message: "Bad." }]
            });
            previewListNodes.mockResolvedValue(Result.ok([news]));

            await presenter.refresh(input([node("news", "testList")]));

            expect(presenter.previewOf("news")).toEqual(news);
            expect(presenter.previewOf("posts")).toBeNull();
        });

        it("replaces a node's entry with an adopted preview", async () => {
            previewListNodes.mockResolvedValue(Result.ok([preview("news", previewNodes(2))]));
            await presenter.refresh(input(createTree()));

            const adopted = preview("news", previewNodes(7, "adopted"), { totalCount: 7 });
            presenter.adopt(node("news", "testList", { expandPlacement: "inline" }), adopted);

            expect(presenter.previewOf("news")).toEqual(adopted);
            expect(presenter.vm.rows["news"].placement).toBe("inline");
            expect(presenter.vm.rows["news"].rows[0].title).toBe("adopted 1");
            expect(presenter.vm.counts["news"]).toBe(7);
        });

        it("adds an entry for a node the last refresh did not return", () => {
            const adopted = preview("news", previewNodes(1));

            presenter.adopt(node("news", "testList"), adopted);

            expect(presenter.previewOf("news")).toEqual(adopted);
            expect(Object.keys(presenter.vm.rows)).toEqual(["news"]);
        });

        it("keeps an adopted preview over a refresh started before it", async () => {
            const pending = deferred<Result<ListNodePreview[], DomainError>>();
            previewListNodes.mockReturnValue(pending.promise);
            const running = presenter.refresh(input(createTree()));

            const adopted = preview("news", previewNodes(3, "adopted"));
            presenter.adopt(node("news", "testList"), adopted);
            pending.resolve(
                Result.ok([
                    preview("news", previewNodes(1, "old")),
                    preview("posts", previewNodes(2, "post"))
                ])
            );
            await running;

            expect(presenter.previewOf("news")).toEqual(adopted);
            expect(presenter.vm.rows["posts"].rows).toHaveLength(2);
            expect(presenter.vm.loading).toBe(false);
        });

        it("keeps an adopted preview when a refresh started before it fails", async () => {
            const pending = deferred<Result<ListNodePreview[], DomainError>>();
            previewListNodes.mockReturnValue(pending.promise);
            const running = presenter.refresh(input(createTree()));

            const adopted = preview("news", previewNodes(3, "adopted"));
            presenter.adopt(node("news", "testList"), adopted);
            pending.resolve(Result.fail(new DomainError({ message: "Network down." })));
            await running;

            expect(Object.keys(presenter.vm.rows)).toEqual(["news"]);
            expect(presenter.previewOf("news")).toEqual(adopted);
        });

        it("takes a refresh started after the adopt", async () => {
            presenter.adopt(node("news", "testList"), preview("news", previewNodes(3, "adopted")));
            const fresh = preview("news", previewNodes(1, "fresh"));
            previewListNodes.mockResolvedValue(Result.ok([fresh]));

            await presenter.refresh(input([node("news", "testList")]));

            expect(presenter.previewOf("news")).toEqual(fresh);
        });

        it("gives previewFor only for the input the preview was sent with", async () => {
            const loaded = preview("news", previewNodes(2));
            previewListNodes.mockResolvedValue(Result.ok([loaded]));
            const news = node("news", "testList", { data: { limit: 3 } });
            await presenter.refresh(input([news]));

            expect(presenter.previewFor(news)).toEqual(loaded);
            expect(presenter.previewFor({ ...news, title: "Other" })).toEqual(loaded);
            expect(presenter.previewFor({ ...news, data: { limit: 4 } })).toBeNull();
            expect(presenter.previewFor({ ...news, expandPlacement: "inline" })).toBeNull();
            expect(presenter.previewFor({ ...news, title: "" })).toBeNull();

            const edited = { ...news, data: { limit: 4 } };
            const adopted = preview("news", previewNodes(1));
            presenter.adopt(edited, adopted);
            expect(presenter.previewFor(edited)).toEqual(adopted);
            expect(presenter.previewFor(news)).toBeNull();
        });

        it("drops adopted previews on reset", () => {
            presenter.adopt(node("news", "testList"), preview("news", previewNodes(1)));

            presenter.reset();

            expect(presenter.previewOf("news")).toBeNull();
        });
    });
});
