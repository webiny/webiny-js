import React from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { act } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { Container } from "@webiny/di";
import { Route } from "@webiny/app/features/router/Route.js";
import { WorkflowEditorPresenter } from "~/editor/presentation/editor/abstractions.js";
import { renderWithContainer } from "~/review/testing/renderWithContainer.js";
import { createEditorViewModel } from "~/editor/testing/createEditorViewModel.js";
import { WorkflowEditorModelRouteSync } from "./WorkflowEditorModelRouteSync.js";

const hoisted = vi.hoisted(() => {
    return { params: {} as Record<string, unknown>, replaceRouteParams: vi.fn() };
});

vi.mock("@webiny/app-admin", async importOriginal => {
    const actual = await importOriginal<typeof import("@webiny/app-admin")>();
    return {
        ...actual,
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

const setup = (activeModelId: string | null, urlParams: Record<string, unknown> = {}) => {
    hoisted.params = urlParams;
    hoisted.replaceRouteParams.mockClear();
    const base = createEditorViewModel();
    const vm = observable({ ...base, panel: { ...base.panel, rows: createRows(activeModelId) } });
    const container = new Container();
    container.registerInstance(WorkflowEditorPresenter, {
        vm
    } as unknown as WorkflowEditorPresenter.Interface);
    renderWithContainer(<WorkflowEditorModelRouteSync route={route} />, container);
    return {
        open: async (modelId: string) => {
            await act(async () => {
                runInAction(() => {
                    vm.panel.rows = createRows(modelId);
                });
            });
        }
    };
};

const applyLastReplace = (current: Record<string, unknown>) => {
    const calls = hoisted.replaceRouteParams.mock.calls;
    const update = calls[calls.length - 1][0];
    return update(current);
};

describe("WorkflowEditorModelRouteSync", () => {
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
