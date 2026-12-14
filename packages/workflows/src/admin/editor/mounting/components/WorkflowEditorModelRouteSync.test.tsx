// @vitest-environment jsdom
import React from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { act } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { Container } from "@webiny/di";
import { LocalStorageFeature } from "@webiny/app/features/localStorage/feature.js";
import { SortablePresenter } from "@webiny/app-admin/presentation/sortable/index.js";
import { createFakeSortable } from "~/admin/editor/testing/fakeSortablePresenter.js";
import { createFakeEditorViewPresenter } from "~/admin/editor/testing/fakeEditorViewPresenter.js";
import { WorkflowEditorView } from "~/admin/editor/presentation/editor/components/WorkflowEditorView.js";
import { Route } from "@webiny/app/features/router/Route.js";
import { WorkflowEditorPresenter } from "~/admin/editor/presentation/editor/abstractions.js";
import { renderWithContainer } from "~/admin/review/testing/renderWithContainer.js";
import { createEditorViewModel } from "~/admin/editor/testing/createEditorViewModel.js";
import type { WorkflowEditorAppAdapter } from "~/admin/editor/WorkflowEditorAppAdapter.js";

vi.mock("~/admin/editor/presentation/stepDrawer/StepDrawer.js", () => {
    return { StepDrawer: () => null };
});

vi.mock("~/admin/editor/presentation/editor/components/useLeaveGuard.js", () => {
    return { useLeaveGuard: vi.fn() };
});

const hoisted = vi.hoisted(() => {
    return { params: {} as Record<string, unknown>, replaceRouteParams: vi.fn() };
});

vi.mock("@webiny/app-admin", async importOriginal => {
    const actual = await importOriginal<typeof import("@webiny/app-admin")>();
    return {
        ...actual,
        AdminConfig: Object.assign(() => null, { Breadcrumb: () => null }),
        useRoute: () => {
            return {
                route: { params: hoisted.params },
                replaceRouteParams: hoisted.replaceRouteParams
            };
        }
    };
});

const route = new Route({ name: "Test/Workflows", path: "/test/workflows" });

const createRows = (activeModelId: string | null) => {
    return ["article", "page"].map(modelId => {
        return {
            modelId,
            name: modelId,
            subLine: "No workflow",
            bound: false,
            unsaved: false,
            active: modelId === activeModelId,
            actionsDisabled: false
        };
    });
};

interface ViewModelHandle {
    open(modelId: string): Promise<void>;
}

const app = {
    appKind: "cms",
    panelLabel: "Content models",
    appliesToLabel: "CMS",
    init: vi.fn(),
    renderModelIcon: () => null
} as unknown as WorkflowEditorAppAdapter;

/*
 * The feature is transient, so every resolve is a new presenter. Only the first one is the view's
 * own (the one with rows); a second resolve gets an empty, never-initialised presenter.
 */
const setup = (activeModelId: string | null, urlParams: Record<string, unknown> = {}) => {
    hoisted.params = urlParams;
    hoisted.replaceRouteParams.mockClear();
    const base = createEditorViewModel();
    const vm = observable({ ...base, panel: { ...base.panel, rows: createRows(activeModelId) } });
    const emptyVm = createEditorViewModel();
    emptyVm.panel.rows = [];
    let resolved = 0;
    const container = new Container();
    LocalStorageFeature.register(container, { prefix: "test" });
    container.registerInstance(SortablePresenter, createFakeSortable());
    container.registerFactory(WorkflowEditorPresenter, () => {
        const fake = createFakeEditorViewPresenter(resolved === 0 ? vm : emptyVm);
        resolved++;
        return {
            ...fake,
            init: vi.fn(),
            dispose: vi.fn()
        } as unknown as WorkflowEditorPresenter.Interface;
    });
    renderWithContainer(
        <WorkflowEditorView app={app} route={route} breadcrumbName="cms.workflows" />,
        container
    );
    const handle: ViewModelHandle = {
        open: async (modelId: string) => {
            await act(async () => {
                runInAction(() => {
                    vm.panel.rows = createRows(modelId);
                });
            });
        }
    };
    return handle;
};

const applyLastReplace = (current: Record<string, unknown>) => {
    const calls = hoisted.replaceRouteParams.mock.calls;
    const update = calls[calls.length - 1][0];
    return update(current);
};

describe("WorkflowEditorView route sync", () => {
    it("replaces the URL with the model the editor opens by default", () => {
        setup("article");

        expect(hoisted.replaceRouteParams).toHaveBeenCalledTimes(1);
        expect(applyLastReplace({})).toEqual({ modelId: "article" });
    });

    it("leaves the URL alone when it already names the open model", () => {
        setup("article", { modelId: "article" });

        expect(hoisted.replaceRouteParams).not.toHaveBeenCalled();
    });

    it("replaces the URL when another model is opened (a select or a confirmed discard)", async () => {
        const { open } = setup("article", { modelId: "article" });

        await open("page");

        expect(hoisted.replaceRouteParams).toHaveBeenCalledTimes(1);
        expect(applyLastReplace({ modelId: "article" })).toEqual({ modelId: "page" });
    });

    it("does not touch the URL while the open model stays (a cancelled or blocked switch)", async () => {
        const { open } = setup("article", { modelId: "article" });

        await open("article");

        expect(hoisted.replaceRouteParams).not.toHaveBeenCalled();
    });

    it("does nothing while no model is open", () => {
        setup(null);

        expect(hoisted.replaceRouteParams).not.toHaveBeenCalled();
    });
});
