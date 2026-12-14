// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Result } from "@webiny/feature/admin";
import { createEditorStepType } from "~/admin/editor/testing/editorFixtures.js";
import { createStepTypes } from "~/admin/editor/testing/draftFixtures.js";
import { createWorkflowModelPage } from "~/admin/editor/testing/editorFixtures.js";
import { createNotificationTransport } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowModelRow } from "~/admin/editor/testing/editorFixtures.js";
import { createResultDeferred } from "~/admin/editor/testing/createResultDeferred.js";
import { createEditorPresenterSetup } from "~/admin/editor/testing/editorPresenterSetup.js";
import type { NotificationTransport } from "~/admin/editor/domain/types.js";
import type { WorkflowModelPage } from "~/admin/editor/domain/types.js";

afterEach(() => {
    vi.useRealTimers();
});

describe("WorkflowEditorPresenter: init (R279, D162)", () => {
    it("shows no access without the editor permission and loads nothing", async () => {
        const { presenter, params, app, listWorkflowModels, listStepTypes } =
            createEditorPresenterSetup({
                editor: false
            });

        await presenter.init(params);

        expect(presenter.vm.status).toBe("noAccess");
        expect(app.init).not.toHaveBeenCalled();
        expect(listWorkflowModels.execute).not.toHaveBeenCalled();
        expect(listStepTypes.execute).not.toHaveBeenCalled();
    });

    it("is loading until the first page arrives, then ready", async () => {
        const { presenter, params, listWorkflowModels } = createEditorPresenterSetup();
        const page = createResultDeferred<WorkflowModelPage>();
        listWorkflowModels.execute.mockReturnValue(page.promise);

        const pending = presenter.init(params);
        await vi.waitFor(() => expect(listWorkflowModels.execute).toHaveBeenCalled());

        expect(presenter.vm.status).toBe("loading");
        expect(presenter.vm.panel.loading).toBe(true);

        page.resolve(createWorkflowModelPage());
        await pending;

        expect(presenter.vm.status).toBe("ready");
        expect(presenter.vm.panel.loading).toBe(false);
        expect(presenter.vm.error).toBeNull();
    });

    it("initialises the app adapter before it lists the models (the icons need the cache)", async () => {
        const { presenter, params, app, listWorkflowModels } = createEditorPresenterSetup();

        await presenter.init(params);

        const initOrder = app.init.mock.invocationCallOrder[0];
        const listOrder = listWorkflowModels.execute.mock.invocationCallOrder[0];
        expect(initOrder).toBeLessThan(listOrder);
    });

    it("lists the first page of 20 with no search and no cursor (R280)", async () => {
        const { presenter, params, listWorkflowModels } = createEditorPresenterSetup();

        await presenter.init(params);

        expect(listWorkflowModels.execute).toHaveBeenCalledTimes(1);
        expect(listWorkflowModels.execute).toHaveBeenCalledWith({
            app: "cms",
            search: "",
            hasWorkflow: null,
            limit: 20,
            after: null
        });
    });

    it("opens the model named by initialModelId instead of the first one", async () => {
        const { presenter, params, listWorkflowModels } = createEditorPresenterSetup();
        listWorkflowModels.execute.mockResolvedValue(
            Result.ok(
                createWorkflowModelPage({
                    rows: [
                        createWorkflowModelRow(),
                        createWorkflowModelRow({ model: "cms.page", modelId: "page", name: "Page" })
                    ]
                })
            )
        );

        await presenter.init({ ...params, initialModelId: "page" });

        const active = presenter.vm.panel.rows.filter(row => row.active);
        expect(active.map(row => row.name)).toEqual(["Page"]);
    });

    it("opens the first model when initialModelId is unknown or absent", async () => {
        const { presenter, params, listWorkflowModels } = createEditorPresenterSetup();
        listWorkflowModels.execute.mockResolvedValue(
            Result.ok(
                createWorkflowModelPage({
                    rows: [
                        createWorkflowModelRow(),
                        createWorkflowModelRow({ model: "cms.page", modelId: "page", name: "Page" })
                    ]
                })
            )
        );

        await presenter.init({ ...params, initialModelId: "missing" });
        expect(presenter.vm.status).toBe("ready");
        expect(presenter.vm.panel.rows.filter(row => row.active).map(row => row.name)).toEqual([
            "Article"
        ]);

        await presenter.init(params);
        expect(presenter.vm.panel.rows.filter(row => row.active).map(row => row.name)).toEqual([
            "Article"
        ]);
    });

    it("takes the panel label and the search flag from the app adapter", async () => {
        const cms = createEditorPresenterSetup({ appKind: "cms" });
        const wb = createEditorPresenterSetup({ appKind: "wb" });

        await cms.presenter.init(cms.params);
        await wb.presenter.init(wb.params);

        expect(cms.presenter.vm.panel.label).toBe("Content models");
        expect(cms.presenter.vm.panel.showSearch).toBe(true);
        expect(wb.presenter.vm.panel.label).toBe("Website Builder");
        expect(wb.presenter.vm.panel.showSearch).toBe(false);
        expect(cms.listWorkflowModels.execute).toHaveBeenCalledWith({
            app: "cms",
            search: "",
            hasWorkflow: null,
            limit: 20,
            after: null
        });
        expect(wb.listWorkflowModels.execute).toHaveBeenCalledWith({
            app: "wb",
            search: "",
            hasWorkflow: null,
            limit: 20,
            after: null
        });
    });

    it("still opens the editor when the adapter init fails: only the icons are missing", async () => {
        const { presenter, params, app, listWorkflowModels } = createEditorPresenterSetup();
        app.init.mockRejectedValueOnce(new Error("Models are not available."));

        await presenter.init(params);

        expect(presenter.vm.status).toBe("ready");
        expect(presenter.vm.error).toBeNull();
        expect(listWorkflowModels.execute).toHaveBeenCalledTimes(1);
        expect(presenter.vm.header?.name).toBe("Article review");
    });

    it("fails when the first page fails, and retry loads it again", async () => {
        const { presenter, params, listWorkflowModels } = createEditorPresenterSetup();
        listWorkflowModels.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "The server did not respond." }))
        );

        await presenter.init(params);

        expect(presenter.vm.status).toBe("failed");
        expect(presenter.vm.error).toBe("The server did not respond.");

        await presenter.retry();

        expect(presenter.vm.status).toBe("ready");
    });

    it("lists the rows render-ready (R280)", async () => {
        const { presenter, params, listWorkflowModels } = createEditorPresenterSetup();
        listWorkflowModels.execute.mockResolvedValue(
            Result.ok(
                createWorkflowModelPage({
                    rows: [
                        createWorkflowModelRow({
                            model: "cms.blog",
                            modelId: "blog",
                            name: "Blog",
                            workflow: null
                        }),
                        createWorkflowModelRow({
                            model: "cms.press",
                            modelId: "press",
                            name: "Press"
                        })
                    ]
                })
            )
        );

        await presenter.init(params);

        expect(presenter.vm.panel.rows.map(row => row.modelId)).toEqual(["blog", "press"]);
        expect(presenter.vm.panel.rows[0]).toMatchObject({
            name: "Blog",
            subLine: "No workflow",
            bound: false
        });
    });

    it("opens the first model on its own: a bound workflow loads into the draft", async () => {
        const { presenter, params, getWorkflow } = createEditorPresenterSetup();

        await presenter.init(params);

        expect(getWorkflow.execute).toHaveBeenCalledWith({ app: "cms", id: "workflow-1" });
        expect(presenter.vm.header).toEqual({
            name: "Article review",
            nameError: null,
            appliesTo: "Applies to Article (CMS) · Created by Ada Lovelace on 17.10.2026",
            dirty: false,
            saving: false,
            canSave: false,
            canDelete: true
        });
        expect(presenter.vm.empty).toBeNull();
        expect(presenter.vm.detail).toBe("workflow");
        expect(presenter.vm.panel.rows[0]).toMatchObject({ active: true, subLine: "1 step" });
    });

    it("shows the empty state when the first model has no workflow", async () => {
        const { presenter, params, listWorkflowModels, getWorkflow } = createEditorPresenterSetup();
        listWorkflowModels.execute.mockResolvedValue(
            Result.ok(
                createWorkflowModelPage({ rows: [createWorkflowModelRow({ workflow: null })] })
            )
        );

        await presenter.init(params);

        expect(getWorkflow.execute).not.toHaveBeenCalled();
        expect(presenter.vm.header).toBeNull();
        expect(presenter.vm.empty).toEqual({
            title: "Article has no workflow",
            description:
                "Add a workflow to require a review before Article content can be published."
        });
        expect(presenter.vm.detail).toBe("empty");
    });

    it("opens nothing when there is no model", async () => {
        const { presenter, params, listWorkflowModels } = createEditorPresenterSetup();
        listWorkflowModels.execute.mockResolvedValue(
            Result.ok(createWorkflowModelPage({ rows: [] }))
        );

        await presenter.init(params);

        expect(presenter.vm.status).toBe("ready");
        expect(presenter.vm.header).toBeNull();
        expect(presenter.vm.empty).toBeNull();
    });
});

describe("WorkflowEditorPresenter: options (R269, R275, R281, R284)", () => {
    it("loads every list and reports each as ready", async () => {
        const { presenter, params, listAiModels } = createEditorPresenterSetup();

        await presenter.init(params);

        const options = presenter.getOptions();
        expect(options.stepTypes.status).toBe("ready");
        expect(options.stepTypes.items.map(item => item.type)).toEqual([
            "review",
            "ai",
            "automation"
        ]);
        expect(options.automations).toMatchObject({ status: "ready" });
        expect(options.automations.items.map(item => item.id)).toEqual(["send-webhook"]);
        expect(options.transports.items.map(item => item.id)).toEqual(["e-mail"]);
        expect(options.aiModels).toMatchObject({ status: "ready" });
        expect(options.aiModels.items.map(item => item.id)).toEqual(["openai/gpt-4o"]);
        expect(options.aiTools.items.map(item => item.name)).toEqual(["readContent"]);
        expect(listAiModels.execute).toHaveBeenCalledTimes(1);
        expect(presenter.vm.optionsBanner).toBeNull();
    });

    it("reports a list as loading while it is pending", async () => {
        const { presenter, params, listNotificationTransports } = createEditorPresenterSetup();
        const transports = createResultDeferred<NotificationTransport[]>();
        listNotificationTransports.execute.mockReturnValue(transports.promise);

        const pending = presenter.init(params);
        await vi.waitFor(() => expect(listNotificationTransports.execute).toHaveBeenCalled());

        expect(presenter.getOptions().transports.status).toBe("loading");
        expect(presenter.vm.optionsBanner).toBeNull();

        transports.resolve([createNotificationTransport()]);
        await pending;

        expect(presenter.getOptions().transports.status).toBe("ready");
    });

    it("never asks for AI models or tools when the AI row has no config schema, and calls them ready and empty", async () => {
        const { presenter, params, listStepTypes, listAiModels, listAiTools } =
            createEditorPresenterSetup();
        listStepTypes.execute.mockResolvedValue(
            Result.ok([
                createEditorStepType({ type: "review", title: "Review" }),
                createEditorStepType({
                    type: "ai",
                    title: "AI",
                    available: true,
                    configSchema: null
                })
            ])
        );

        await presenter.init(params);

        expect(listAiModels.execute).not.toHaveBeenCalled();
        expect(listAiTools.execute).not.toHaveBeenCalled();
        const options = presenter.getOptions();
        expect(options.aiModels).toEqual({ status: "ready", items: [] });
        expect(options.aiTools).toEqual({ status: "ready", items: [] });
        expect(presenter.vm.optionsBanner).toBeNull();
    });

    it("never asks for AI models or tools when the AI step type is unavailable", async () => {
        const { presenter, params, listStepTypes, listAiModels } = createEditorPresenterSetup();
        const stepTypes = createStepTypes().map(item => {
            return item.type === "ai" ? { ...item, available: false } : item;
        });
        listStepTypes.execute.mockResolvedValue(Result.ok(stepTypes));

        await presenter.init(params);

        expect(listAiModels.execute).not.toHaveBeenCalled();
        expect(presenter.getOptions().aiModels.status).toBe("ready");
    });

    it("does not request the AI lists when the step types fail, and shows the banner", async () => {
        const { presenter, params, listStepTypes, listAiModels } = createEditorPresenterSetup();
        listStepTypes.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "down" }))
        );

        await presenter.init(params);

        expect(listAiModels.execute).not.toHaveBeenCalled();
        expect(presenter.getOptions().stepTypes).toEqual({ status: "failed", items: [] });
        expect(presenter.getOptions().aiModels.status).toBe("ready");
        expect(presenter.vm.optionsBanner).toEqual({ message: "Could not load the step options." });
    });

    it("fails one list alone, keeps the others and shows the banner", async () => {
        const { presenter, params, listNotificationTransports } = createEditorPresenterSetup();
        listNotificationTransports.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "down" }))
        );

        await presenter.init(params);

        expect(presenter.vm.status).toBe("ready");
        expect(presenter.vm.optionsBanner).toEqual({ message: "Could not load the step options." });
        const options = presenter.getOptions();
        expect(options.transports).toEqual({ status: "failed", items: [] });
        expect(options.automations.status).toBe("ready");
        expect(options.stepTypes.status).toBe("ready");
        expect(options.stepTypes.items).toHaveLength(3);
    });

    it("calls an empty list that loaded ready, not failed, and shows no banner", async () => {
        const { presenter, params, listNotificationTransports } = createEditorPresenterSetup();
        listNotificationTransports.execute.mockResolvedValue(Result.ok([]));

        await presenter.init(params);

        expect(presenter.getOptions().transports).toEqual({ status: "ready", items: [] });
        expect(presenter.vm.optionsBanner).toBeNull();
    });

    it("makes the failed list ready and clears the banner when Try again reloads", async () => {
        const { presenter, params, listNotificationTransports } = createEditorPresenterSetup();
        listNotificationTransports.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "down" }))
        );
        await presenter.init(params);

        await presenter.retryOptions();

        expect(presenter.vm.optionsBanner).toBeNull();
        expect(presenter.getOptions().transports.status).toBe("ready");
        expect(presenter.getOptions().transports.items).toHaveLength(1);
    });

    it("fails a failed AI list with no items and shows the banner", async () => {
        const { presenter, params, listAiModels } = createEditorPresenterSetup();
        listAiModels.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "down" }))
        );

        await presenter.init(params);

        const options = presenter.getOptions();
        expect(options.aiModels).toEqual({ status: "failed", items: [] });
        expect(options.aiTools.status).toBe("ready");
        expect(presenter.vm.optionsBanner).not.toBeNull();
    });
});

describe("WorkflowEditorPresenter: dispose", () => {
    it("resets the state and drops a pending response", async () => {
        const { presenter, params, listWorkflowModels, getWorkflow } = createEditorPresenterSetup();
        const page = createResultDeferred<WorkflowModelPage>();
        listWorkflowModels.execute.mockReturnValue(page.promise);
        const pending = presenter.init(params);
        await vi.waitFor(() => expect(listWorkflowModels.execute).toHaveBeenCalled());

        presenter.dispose();
        page.resolve(createWorkflowModelPage());
        await pending;

        expect(presenter.vm.status).toBe("loading");
        expect(presenter.vm.panel.rows).toEqual([]);
        expect(getWorkflow.execute).not.toHaveBeenCalled();
    });

    it("drops a pending search timer", async () => {
        const { presenter, params, listWorkflowModels } = createEditorPresenterSetup();
        await presenter.init(params);
        listWorkflowModels.execute.mockClear();
        vi.useFakeTimers();

        presenter.setSearch("art");
        presenter.dispose();
        await vi.advanceTimersByTimeAsync(1000);

        expect(listWorkflowModels.execute).not.toHaveBeenCalled();
        expect(presenter.vm.panel.search).toBe("");
    });
});
