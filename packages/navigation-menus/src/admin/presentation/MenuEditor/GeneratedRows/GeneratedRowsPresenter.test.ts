import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import { afterEach } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";
import type { ListPreviewNode } from "~/admin/domain/ListNodePreview.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions/index.js";
import { GeneratedRowsPresenter as Abstraction } from "./abstractions.js";
import { PREVIEW_ROWS } from "./abstractions.js";
import type { GeneratedRowsLoadInput } from "./abstractions.js";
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

type PreviewResult = Result<ListNodePreview[], DomainError>;

const READ_AT = "2026-12-07T14:32:00.000Z";

const news = (): EditorNode => node("news", "testList");
const posts = (): EditorNode => node("posts", "testList", { expandPlacement: "inline" });

const input = (
    nodes: EditorNode[],
    overrides: Partial<GeneratedRowsLoadInput> = {}
): GeneratedRowsLoadInput => ({
    menuId: "main",
    nodes,
    enabled: true,
    ...overrides
});

describe("GeneratedRowsPresenter", () => {
    let presenter: Abstraction.Interface;
    let previewListNodes: Mock;

    beforeEach(() => {
        vi.restoreAllMocks();
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date(READ_AT));
        const container = new Container();
        previewListNodes = vi.fn(async () => Result.ok([]));
        container.registerInstance(PreviewListNodesUseCase, {
            execute: previewListNodes
        } as unknown as PreviewListNodesUseCase.Interface);
        container.register(GeneratedRowsPresenter);
        presenter = container.resolve(Abstraction);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("loads several list nodes with one preview call", async () => {
        previewListNodes.mockImplementation(async (_menuId: string, nodes: EditorNode[]) =>
            Result.ok(nodes.map(item => preview(item.id, previewNodes(2))))
        );

        await presenter.load(input([news(), posts()]));

        expect(previewListNodes).toHaveBeenCalledTimes(1);
        expect(previewListNodes).toHaveBeenCalledWith("main", [news(), posts()]);
        expect(Object.keys(presenter.vm.rows)).toEqual(["news", "posts"]);
        expect(presenter.vm.readAt).toEqual({ news: READ_AT, posts: READ_AT });
    });

    it("marks only the node the answer misses as failed", async () => {
        previewListNodes.mockResolvedValue(Result.ok([preview("news", previewNodes(2))]));

        await presenter.load(input([news(), posts()]));

        expect(Object.keys(presenter.vm.rows)).toEqual(["news"]);
        expect(presenter.vm.failedIds).toEqual(["posts"]);
        expect(presenter.vm.loadingIds).toEqual([]);
    });

    it("a drop of one node during a batch load keeps the other node's rows", async () => {
        const pending = deferred<PreviewResult>();
        previewListNodes.mockReturnValue(pending.promise);

        const running = presenter.load(input([news(), posts()]));
        expect(presenter.vm.loadingIds).toEqual(["news", "posts"]);
        presenter.drop("news");
        pending.resolve(
            Result.ok([preview("news", previewNodes(1)), preview("posts", previewNodes(3))])
        );
        await running;

        expect(Object.keys(presenter.vm.rows)).toEqual(["posts"]);
        expect(presenter.vm.rows["posts"].rows).toHaveLength(3);
        expect(presenter.vm.loadingIds).toEqual([]);
        expect(presenter.vm.failedIds).toEqual([]);
    });

    it("makes no call for an empty batch", async () => {
        await presenter.load(input([]));

        expect(previewListNodes).not.toHaveBeenCalled();
    });

    it("loads one list node with one preview call and records the read time", async () => {
        const listNode = news();
        previewListNodes.mockResolvedValue(Result.ok([preview("news", previewNodes(2))]));

        await presenter.load(input([listNode]));

        expect(previewListNodes).toHaveBeenCalledTimes(1);
        expect(previewListNodes).toHaveBeenCalledWith("main", [listNode]);
        expect(Object.keys(presenter.vm.rows)).toEqual(["news"]);
        expect(presenter.vm.readAt).toEqual({ news: READ_AT });
        expect(presenter.vm.loadingIds).toEqual([]);
        expect(presenter.vm.failedIds).toEqual([]);
    });

    it("makes no call and shows no rows without edit permission", async () => {
        await presenter.load(input([news()], { enabled: false }));

        expect(previewListNodes).not.toHaveBeenCalled();
        expect(presenter.vm.rows).toEqual({});
        expect(presenter.vm.loadingIds).toEqual([]);
    });

    it("shows the first rows and a show-all count of the returned nodes, ignoring totalCount", async () => {
        previewListNodes.mockResolvedValue(
            Result.ok([preview("news", previewNodes(12), { totalCount: 500 })])
        );

        await presenter.load(input([news()]));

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
    });

    it("shows all returned rows after show all", async () => {
        previewListNodes.mockResolvedValue(Result.ok([preview("news", previewNodes(12))]));
        await presenter.load(input([news()]));

        presenter.showAll("news");

        expect(presenter.vm.rows["news"].rows).toHaveLength(12);
        expect(presenter.vm.rows["news"].showAllCount).toBeNull();
    });

    it("has no show-all row when every returned row is shown", async () => {
        previewListNodes.mockResolvedValue(
            Result.ok([preview("news", previewNodes(PREVIEW_ROWS))])
        );

        await presenter.load(input([news()]));

        expect(presenter.vm.rows["news"].showAllCount).toBeNull();
    });

    it("keeps the query error of a list node", async () => {
        const queryError = { code: "fieldRemoved", field: "Region", message: "Removed." };
        previewListNodes.mockResolvedValue(Result.ok([preview("news", [], { queryError })]));

        await presenter.load(input([news()]));

        expect(presenter.vm.queryErrors).toEqual({ news: queryError });
        expect(presenter.vm.rows["news"].rows).toEqual([]);
    });

    it("marks a failed read", async () => {
        previewListNodes.mockResolvedValue(
            Result.fail(new DomainError({ message: "Network down." }))
        );

        await expect(presenter.load(input([news()]))).resolves.toBe(undefined);

        expect(presenter.vm.failedIds).toEqual(["news"]);
        expect(presenter.vm.rows).toEqual({});
        expect(presenter.vm.loadingIds).toEqual([]);
    });

    it("drops the rows of a node whose next read fails and clears the mark on the next answer", async () => {
        previewListNodes.mockResolvedValueOnce(Result.ok([preview("news", previewNodes(2))]));
        await presenter.load(input([news()]));
        previewListNodes.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "Network down." }))
        );
        await presenter.load(input([news()]));
        expect(presenter.vm.rows).toEqual({});
        expect(presenter.vm.failedIds).toEqual(["news"]);

        previewListNodes.mockResolvedValueOnce(Result.ok([preview("news", previewNodes(1))]));
        await presenter.load(input([news()]));

        expect(presenter.vm.failedIds).toEqual([]);
        expect(presenter.vm.rows["news"].rows).toHaveLength(1);
    });

    it("marks a read without the node's preview as failed", async () => {
        previewListNodes.mockResolvedValue(Result.ok([]));

        await presenter.load(input([news()]));

        expect(presenter.vm.failedIds).toEqual(["news"]);
        expect(presenter.vm.rows).toEqual({});
    });

    it("lists the node as loading while its read runs", async () => {
        const pending = deferred<PreviewResult>();
        previewListNodes.mockReturnValue(pending.promise);

        const running = presenter.load(input([news()]));
        expect(presenter.vm.loadingIds).toEqual(["news"]);
        pending.resolve(Result.ok([preview("news", previewNodes(1))]));
        await running;

        expect(presenter.vm.loadingIds).toEqual([]);
    });

    it("drops a load whose node was dropped meanwhile", async () => {
        const pending = deferred<PreviewResult>();
        previewListNodes.mockReturnValue(pending.promise);

        const running = presenter.load(input([news()]));
        presenter.drop("news");
        pending.resolve(Result.ok([preview("news", previewNodes(1))]));
        await running;

        expect(presenter.vm.rows).toEqual({});
        expect(presenter.vm.readAt).toEqual({});
        expect(presenter.vm.loadingIds).toEqual([]);
    });

    it("drops a node's entry, read time, failed mark and show all", async () => {
        previewListNodes.mockResolvedValueOnce(Result.ok([preview("news", previewNodes(12))]));
        await presenter.load(input([news()]));
        presenter.showAll("news");
        previewListNodes.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "Network down." }))
        );
        await presenter.load(input([posts()]));

        presenter.drop("news");
        presenter.drop("posts");

        // The count stays for the collapsed node's row.
        expect(presenter.vm).toEqual({
            rows: {},
            queryErrors: {},
            readAt: {},
            loadingIds: [],
            failedIds: [],
            lastCounts: { news: 12 }
        });
        expect(presenter.previewFor(news())).toBeNull();
        previewListNodes.mockResolvedValueOnce(Result.ok([preview("news", previewNodes(12))]));
        await presenter.load(input([news()]));
        expect(presenter.vm.rows["news"].rows).toHaveLength(PREVIEW_ROWS);
    });

    it("keeps two nodes' loads apart", async () => {
        const first = deferred<PreviewResult>();
        const second = deferred<PreviewResult>();
        previewListNodes.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

        const loadingNews = presenter.load(input([news()]));
        const loadingPosts = presenter.load(input([posts()]));
        expect(presenter.vm.loadingIds).toEqual(["news", "posts"]);
        second.resolve(Result.ok([preview("posts", previewNodes(3, "post"))]));
        await loadingPosts;
        expect(presenter.vm.loadingIds).toEqual(["news"]);
        first.resolve(Result.ok([preview("news", previewNodes(2, "article"))]));
        await loadingNews;

        expect(presenter.vm.rows["news"].rows.map(row => row.key)).toEqual([
            "article-1",
            "article-2"
        ]);
        expect(presenter.vm.rows["posts"].rows.map(row => row.key)).toEqual([
            "post-1",
            "post-2",
            "post-3"
        ]);
        expect(presenter.vm.loadingIds).toEqual([]);
    });

    it("drops an older load of a node a newer load of it superseded", async () => {
        const older = deferred<PreviewResult>();
        const newer = deferred<PreviewResult>();
        previewListNodes.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise);

        const first = presenter.load(input([news()]));
        const second = presenter.load(input([news()]));
        newer.resolve(Result.ok([preview("news", previewNodes(1, "new"))]));
        await second;
        older.resolve(Result.ok([preview("news", previewNodes(1, "old"))]));
        await first;

        expect(presenter.vm.rows["news"].rows[0].key).toBe("new-1");
        expect(presenter.vm.loadingIds).toEqual([]);
    });

    it("keeps the node loading while a newer load of it runs", async () => {
        const older = deferred<PreviewResult>();
        const newer = deferred<PreviewResult>();
        previewListNodes.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise);

        const first = presenter.load(input([news()]));
        const second = presenter.load(input([news()]));
        older.resolve(Result.ok([preview("news", previewNodes(1, "old"))]));
        await first;

        expect(presenter.vm.loadingIds).toEqual(["news"]);
        expect(presenter.vm.rows).toEqual({});
        newer.resolve(Result.ok([preview("news", previewNodes(1, "new"))]));
        await second;
        expect(presenter.vm.rows["news"].rows[0].key).toBe("new-1");
    });

    it("drops the result of a load a reset superseded", async () => {
        const pending = deferred<PreviewResult>();
        previewListNodes.mockReturnValue(pending.promise);

        const running = presenter.load(input([news()]));
        presenter.reset();
        pending.resolve(Result.ok([preview("news", previewNodes(1))]));
        await running;

        expect(presenter.vm.rows).toEqual({});
        expect(presenter.vm.loadingIds).toEqual([]);
    });

    it("clears rows, show all, read times and marks on reset", async () => {
        previewListNodes.mockResolvedValueOnce(
            Result.ok([
                preview("news", previewNodes(12), {
                    queryError: { code: "fieldRemoved", field: "Region", message: "Removed." }
                })
            ])
        );
        await presenter.load(input([news()]));
        presenter.showAll("news");
        previewListNodes.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "Network down." }))
        );
        await presenter.load(input([posts()]));

        presenter.reset();

        expect(presenter.vm).toEqual({
            rows: {},
            queryErrors: {},
            readAt: {},
            loadingIds: [],
            failedIds: [],
            lastCounts: {}
        });
        previewListNodes.mockResolvedValueOnce(Result.ok([preview("news", previewNodes(12))]));
        await presenter.load(input([news()]));
        expect(presenter.vm.rows["news"].rows).toHaveLength(PREVIEW_ROWS);
    });

    describe("last generated counts", () => {
        it("keeps the last count of each read, the show-all count or the rows shown", async () => {
            previewListNodes.mockResolvedValue(
                Result.ok([preview("news", previewNodes(12)), preview("posts", previewNodes(3))])
            );

            await presenter.load(input([news(), posts()]));

            expect(presenter.vm.lastCounts).toEqual({ news: 12, posts: 3 });
            presenter.showAll("news");
            expect(presenter.vm.lastCounts).toEqual({ news: 12, posts: 3 });
        });

        it("keeps the count when a collapse drops the rows", async () => {
            previewListNodes.mockResolvedValue(Result.ok([preview("news", previewNodes(7))]));
            await presenter.load(input([news()]));

            presenter.drop("news");

            expect(presenter.vm.rows).toEqual({});
            expect(presenter.vm.lastCounts).toEqual({ news: 7 });
        });

        it("clears the counts of the given nodes only", async () => {
            previewListNodes.mockResolvedValue(
                Result.ok([preview("news", previewNodes(7)), preview("posts", previewNodes(2))])
            );
            await presenter.load(input([news(), posts()]));

            presenter.clearCounts(["news", "missing"]);

            expect(presenter.vm.lastCounts).toEqual({ posts: 2 });
        });

        it("forgets the count of a failed read", async () => {
            previewListNodes.mockResolvedValueOnce(Result.ok([preview("news", previewNodes(7))]));
            await presenter.load(input([news()]));
            previewListNodes.mockResolvedValueOnce(
                Result.fail(new DomainError({ message: "Network down." }))
            );

            await presenter.load(input([news()]));

            expect(presenter.vm.lastCounts).toEqual({});
        });

        it("counts an adopted preview", () => {
            presenter.adopt(news(), preview("news", previewNodes(4)));

            expect(presenter.vm.lastCounts).toEqual({ news: 4 });
        });

        it("has no count for a node never read", () => {
            expect(presenter.vm.lastCounts).toEqual({});
        });
    });

    describe("adopt and previewFor", () => {
        it("keeps each node's whole preview for previewFor", async () => {
            const loaded = preview("news", previewNodes(2), {
                totalCount: 40,
                issues: [{ path: "nodes.news.data.limit", code: "invalidData", message: "Bad." }]
            });
            previewListNodes.mockResolvedValue(Result.ok([loaded]));

            await presenter.load(input([news()]));

            expect(presenter.previewFor(news())).toEqual(loaded);
            expect(presenter.previewFor(posts())).toBeNull();
        });

        it("replaces a node's entry with an adopted preview", async () => {
            previewListNodes.mockResolvedValue(Result.ok([preview("news", previewNodes(2))]));
            await presenter.load(input([news()]));

            const adopted = preview("news", previewNodes(7, "adopted"), { totalCount: 7 });
            const inline = node("news", "testList", { expandPlacement: "inline" });
            presenter.adopt(inline, adopted);

            expect(presenter.previewFor(inline)).toEqual(adopted);
            expect(presenter.previewFor(news())).toBeNull();
            expect(presenter.vm.rows["news"].rows[0].title).toBe("adopted 1");
        });

        it("adopt stores an entry for a node that was never loaded, with a read time", () => {
            const adopted = preview("news", previewNodes(1));

            presenter.adopt(news(), adopted);

            expect(presenter.previewFor(news())).toEqual(adopted);
            expect(Object.keys(presenter.vm.rows)).toEqual(["news"]);
            expect(presenter.vm.readAt).toEqual({ news: READ_AT });
            expect(previewListNodes).not.toHaveBeenCalled();
        });

        it("clears a failed mark on adopt", async () => {
            previewListNodes.mockResolvedValue(
                Result.fail(new DomainError({ message: "Network down." }))
            );
            await presenter.load(input([news()]));

            presenter.adopt(news(), preview("news", previewNodes(1)));

            expect(presenter.vm.failedIds).toEqual([]);
        });

        it("keeps an adopted preview over a load started before it", async () => {
            const pending = deferred<PreviewResult>();
            previewListNodes.mockReturnValue(pending.promise);
            const running = presenter.load(input([news()]));

            const adopted = preview("news", previewNodes(3, "adopted"));
            presenter.adopt(news(), adopted);
            pending.resolve(Result.ok([preview("news", previewNodes(1, "old"))]));
            await running;

            expect(presenter.previewFor(news())).toEqual(adopted);
            expect(presenter.vm.loadingIds).toEqual([]);
        });

        it("keeps an adopted preview when a load started before it fails", async () => {
            const pending = deferred<PreviewResult>();
            previewListNodes.mockReturnValue(pending.promise);
            const running = presenter.load(input([news()]));

            const adopted = preview("news", previewNodes(3, "adopted"));
            presenter.adopt(news(), adopted);
            pending.resolve(Result.fail(new DomainError({ message: "Network down." })));
            await running;

            expect(Object.keys(presenter.vm.rows)).toEqual(["news"]);
            expect(presenter.previewFor(news())).toEqual(adopted);
            expect(presenter.vm.failedIds).toEqual([]);
        });

        it("takes a load started after the adopt", async () => {
            presenter.adopt(news(), preview("news", previewNodes(3, "adopted")));
            const fresh = preview("news", previewNodes(1, "fresh"));
            previewListNodes.mockResolvedValue(Result.ok([fresh]));

            await presenter.load(input([news()]));

            expect(presenter.previewFor(news())).toEqual(fresh);
        });

        it("gives previewFor only for the input the preview was sent with", async () => {
            const loaded = preview("news", previewNodes(2));
            previewListNodes.mockResolvedValue(Result.ok([loaded]));
            const listNode = node("news", "testList", { data: { limit: 3 } });
            await presenter.load(input([listNode]));

            expect(presenter.previewFor(listNode)).toEqual(loaded);
            expect(presenter.previewFor({ ...listNode, title: "Other" })).toEqual(loaded);
            expect(presenter.previewFor({ ...listNode, data: { limit: 4 } })).toBeNull();
            expect(presenter.previewFor({ ...listNode, expandPlacement: "inline" })).toBeNull();
            expect(presenter.previewFor({ ...listNode, title: "" })).toBeNull();

            const edited = { ...listNode, data: { limit: 4 } };
            const adopted = preview("news", previewNodes(1));
            presenter.adopt(edited, adopted);
            expect(presenter.previewFor(edited)).toEqual(adopted);
            expect(presenter.previewFor(listNode)).toBeNull();
        });

        it("drops adopted previews on reset", () => {
            presenter.adopt(news(), preview("news", previewNodes(1)));

            presenter.reset();

            expect(presenter.previewFor(news())).toBeNull();
        });
    });
});
