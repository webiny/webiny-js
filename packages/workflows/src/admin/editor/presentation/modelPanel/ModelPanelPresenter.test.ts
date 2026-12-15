// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Result } from "@webiny/feature/admin";
import { WorkflowDraft } from "~/admin/editor/model/WorkflowDraft.js";
import type { ModelPanelContext } from "./abstractions.js";
import type { WorkflowEditorAppAdapter } from "~/admin/editor/WorkflowEditorAppAdapter.js";
import { createResultDeferred } from "~/admin/editor/testing/createResultDeferred.js";
import { createEditorPresenterSetup } from "~/admin/editor/testing/editorPresenterSetup.js";
import { createWorkflowModelPage } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowModelRow } from "~/admin/editor/testing/editorFixtures.js";

afterEach(() => {
    vi.useRealTimers();
});

const ARTICLE = createWorkflowModelRow({
    model: "cms.article",
    modelId: "article",
    name: "Article",
    workflow: { id: "workflow-1", name: "Article review", stepCount: 1 }
});
const PRESS = createWorkflowModelRow({
    model: "cms.press",
    modelId: "press",
    name: "Press",
    workflow: { id: "workflow-2", name: "Press approval", stepCount: 1 }
});
const BLOG = createWorkflowModelRow({
    model: "cms.blog",
    modelId: "blog",
    name: "Blog",
    workflow: null
});

const createContext = (app: WorkflowEditorAppAdapter): ModelPanelContext => {
    return { app, draft: new WorkflowDraft(), isBusy: () => false };
};

const setupWithThreeModels = () => {
    const setup = createEditorPresenterSetup();
    setup.listWorkflowModels.execute.mockResolvedValue(
        Result.ok(createWorkflowModelPage({ rows: [ARTICLE, PRESS, BLOG] }))
    );
    return setup;
};

describe("ModelPanelPresenter: search (R280, QBZ-20)", () => {
    it("updates the input at once and searches 250 ms after the last keystroke from the first page", async () => {
        const { panel, app, listWorkflowModels } = setupWithThreeModels();
        await panel.init(createContext(app));
        listWorkflowModels.execute.mockClear();
        vi.useFakeTimers();

        panel.setSearch("art");
        panel.setSearch("arti");

        expect(panel.vm.search).toBe("arti");
        await vi.advanceTimersByTimeAsync(249);
        expect(listWorkflowModels.execute).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(1);
        expect(listWorkflowModels.execute).toHaveBeenCalledTimes(1);
        expect(listWorkflowModels.execute).toHaveBeenCalledWith({
            app: "cms",
            search: "arti",
            hasWorkflow: null,
            limit: 20,
            after: null
        });
    });

    it("replaces the rows with the result of the new search", async () => {
        const { panel, app, listWorkflowModels } = setupWithThreeModels();
        await panel.init(createContext(app));
        listWorkflowModels.execute.mockResolvedValue(
            Result.ok(createWorkflowModelPage({ rows: [BLOG] }))
        );
        vi.useFakeTimers();

        panel.setSearch("blog");
        await vi.advanceTimersByTimeAsync(250);

        expect(panel.vm.rows.map(row => row.modelId)).toEqual(["blog"]);
    });

    it("says No models match when the search finds nothing", async () => {
        const { panel, app, listWorkflowModels } = setupWithThreeModels();
        await panel.init(createContext(app));
        listWorkflowModels.execute.mockResolvedValue(
            Result.ok(createWorkflowModelPage({ rows: [] }))
        );
        vi.useFakeTimers();

        panel.setSearch("zzz");
        await vi.advanceTimersByTimeAsync(250);

        expect(panel.vm.rows).toEqual([]);
        expect(panel.vm.emptyText).toBe("No models match “zzz”.");
    });

    it("has no empty text without a search", async () => {
        const { panel, app } = setupWithThreeModels();
        await panel.init(createContext(app));

        expect(panel.vm.emptyText).toBeNull();
    });

    it("drops the answer of an older search", async () => {
        const { panel, app, listWorkflowModels } = setupWithThreeModels();
        await panel.init(createContext(app));
        const first = createResultDeferred<ReturnType<typeof createWorkflowModelPage>>();
        listWorkflowModels.execute.mockReturnValueOnce(first.promise);
        listWorkflowModels.execute.mockResolvedValueOnce(
            Result.ok(createWorkflowModelPage({ rows: [BLOG] }))
        );
        vi.useFakeTimers();

        panel.setSearch("a");
        await vi.advanceTimersByTimeAsync(250);
        panel.setSearch("ab");
        await vi.advanceTimersByTimeAsync(250);
        first.resolve(createWorkflowModelPage({ rows: [PRESS] }));
        await vi.advanceTimersByTimeAsync(0);

        expect(panel.vm.rows.map(row => row.modelId)).toEqual(["blog"]);
    });
});

describe("ModelPanelPresenter: load more (R280)", () => {
    it("appends the next page with the cursor while there is more", async () => {
        const { panel, app, listWorkflowModels } = setupWithThreeModels();
        listWorkflowModels.execute.mockResolvedValueOnce(
            Result.ok(
                createWorkflowModelPage({ rows: [ARTICLE], cursor: "c1", hasMoreItems: true })
            )
        );
        listWorkflowModels.execute.mockResolvedValueOnce(
            Result.ok(createWorkflowModelPage({ rows: [PRESS] }))
        );
        await panel.init(createContext(app));
        expect(panel.vm.hasMore).toBe(true);

        await panel.loadMore();

        expect(listWorkflowModels.execute).toHaveBeenLastCalledWith({
            app: "cms",
            search: "",
            hasWorkflow: null,
            limit: 20,
            after: "c1"
        });
        expect(panel.vm.rows.map(row => row.modelId)).toEqual(["article", "press"]);
        expect(panel.vm.hasMore).toBe(false);
        expect(panel.vm.loadingMore).toBe(false);
    });

    it("restarts at the first page after a load more and replaces the rows", async () => {
        const { panel, app, listWorkflowModels } = setupWithThreeModels();
        listWorkflowModels.execute.mockResolvedValueOnce(
            Result.ok(
                createWorkflowModelPage({ rows: [ARTICLE], cursor: "c1", hasMoreItems: true })
            )
        );
        await panel.init(createContext(app));
        listWorkflowModels.execute.mockResolvedValueOnce(
            Result.ok(createWorkflowModelPage({ rows: [PRESS] }))
        );
        await panel.loadMore();
        listWorkflowModels.execute.mockResolvedValueOnce(
            Result.ok(createWorkflowModelPage({ rows: [BLOG] }))
        );
        vi.useFakeTimers();

        panel.setSearch("x");
        await vi.advanceTimersByTimeAsync(250);

        expect(listWorkflowModels.execute).toHaveBeenLastCalledWith({
            app: "cms",
            search: "x",
            hasWorkflow: null,
            limit: 20,
            after: null
        });
        expect(panel.vm.rows.map(row => row.modelId)).toEqual(["blog"]);
    });

    it("drops a load more answer that arrives after a new search", async () => {
        const { panel, app, listWorkflowModels } = setupWithThreeModels();
        listWorkflowModels.execute.mockResolvedValueOnce(
            Result.ok(
                createWorkflowModelPage({ rows: [ARTICLE], cursor: "c1", hasMoreItems: true })
            )
        );
        await panel.init(createContext(app));
        const nextPage = createResultDeferred<ReturnType<typeof createWorkflowModelPage>>();
        listWorkflowModels.execute.mockReturnValueOnce(nextPage.promise);
        const loading = panel.loadMore();
        listWorkflowModels.execute.mockResolvedValueOnce(
            Result.ok(createWorkflowModelPage({ rows: [BLOG] }))
        );
        vi.useFakeTimers();

        panel.setSearch("x");
        await vi.advanceTimersByTimeAsync(250);
        nextPage.resolve(createWorkflowModelPage({ rows: [PRESS] }));
        await loading;

        expect(panel.vm.rows.map(row => row.modelId)).toEqual(["blog"]);
        expect(panel.vm.loadingMore).toBe(false);
    });

    it("does nothing without more pages", async () => {
        const { panel, app, listWorkflowModels } = setupWithThreeModels();
        await panel.init(createContext(app));
        listWorkflowModels.execute.mockClear();

        await panel.loadMore();

        expect(listWorkflowModels.execute).not.toHaveBeenCalled();
    });

    it("shows a panel error when a page fails and reloads the first page on retry", async () => {
        const { panel, app, listWorkflowModels } = setupWithThreeModels();
        listWorkflowModels.execute.mockResolvedValueOnce(
            Result.ok(
                createWorkflowModelPage({ rows: [ARTICLE], cursor: "c1", hasMoreItems: true })
            )
        );
        await panel.init(createContext(app));
        listWorkflowModels.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "down" }))
        );

        await panel.loadMore();

        expect(panel.listStatus).toBe("ready");
        expect(panel.vm.error).toBe("Could not load workflows");
        expect(panel.vm.rows.map(row => row.modelId)).toEqual(["article"]);

        listWorkflowModels.execute.mockResolvedValueOnce(
            Result.ok(createWorkflowModelPage({ rows: [ARTICLE, PRESS] }))
        );
        await panel.retry();

        expect(panel.vm.error).toBeNull();
        expect(panel.vm.rows.map(row => row.modelId)).toEqual(["article", "press"]);
    });
});

describe("ModelPanelPresenter: workflow filter", () => {
    it("starts with All and shows the control for the CMS only", async () => {
        const cms = createEditorPresenterSetup();
        await cms.panel.init(createContext(cms.app));

        expect(cms.panel.vm.filter).toBe("all");
        expect(cms.panel.vm.showFilter).toBe(true);
    });

    it("reloads from the first page with hasWorkflow true, false and null", async () => {
        const { panel, app, listWorkflowModels } = setupWithThreeModels();
        await panel.init(createContext(app));
        listWorkflowModels.execute.mockClear();

        panel.setWorkflowFilter("with");
        await Promise.resolve();
        panel.setWorkflowFilter("without");
        await Promise.resolve();
        panel.setWorkflowFilter("all");
        await Promise.resolve();

        expect(listWorkflowModels.execute.mock.calls.map(call => call[0])).toEqual([
            { app: "cms", search: "", hasWorkflow: true, limit: 20, after: null },
            { app: "cms", search: "", hasWorkflow: false, limit: 20, after: null },
            { app: "cms", search: "", hasWorkflow: null, limit: 20, after: null }
        ]);
        expect(panel.vm.filter).toBe("all");
    });

    it("does not reload for the filter that is already set", async () => {
        const { panel, app, listWorkflowModels } = setupWithThreeModels();
        await panel.init(createContext(app));
        listWorkflowModels.execute.mockClear();

        panel.setWorkflowFilter("all");

        expect(listWorkflowModels.execute).not.toHaveBeenCalled();
    });
});
