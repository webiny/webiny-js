// @vitest-environment jsdom
import React from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import type { WorkflowEditorPresenter } from "~/admin/editor/presentation/editor/abstractions.js";
import { Container } from "@webiny/di";
import { LocalStorageFeature } from "@webiny/app/features/localStorage/feature.js";
import { SortablePresenter } from "@webiny/app-admin/presentation/sortable/index.js";
import { ModelPanelPresenter } from "~/admin/editor/presentation/modelPanel/abstractions.js";
import { renderWithContainer } from "~/admin/review/testing/renderWithContainer.js";
import { createEditorViewModel } from "~/admin/editor/testing/createEditorViewModel.js";
import { createModelPanelVm } from "~/admin/editor/testing/createModelPanelVm.js";
import { createWorkflowHeaderVm } from "~/admin/editor/testing/createEditorViewModel.js";
import { fakeViewApp } from "~/admin/editor/testing/fakeViewApp.js";
import { createFakeEditorViewPresenter } from "~/admin/editor/testing/fakeEditorViewPresenter.js";
import { FakeModelPanelPresenter } from "~/admin/editor/testing/fakeModelPanelPresenter.js";
import { createFakeSortable } from "~/admin/editor/testing/fakeSortablePresenter.js";
import { WorkflowEditorLayout } from "./WorkflowEditorLayout.js";

vi.mock("./useLeaveGuard.js", () => {
    return { useLeaveGuard: vi.fn() };
});

const app = fakeViewApp;

const HEADER = createWorkflowHeaderVm({ dirty: true, canSave: true });

const renderLayout = (
    overrides: Partial<WorkflowEditorPresenter.ViewModel> = {},
    panel = new FakeModelPanelPresenter()
) => {
    const presenter = createFakeEditorViewPresenter(createEditorViewModel(overrides));
    const container = new Container();
    LocalStorageFeature.register(container, { prefix: "test" });
    container.registerInstance(SortablePresenter, createFakeSortable());
    container.registerInstance(ModelPanelPresenter, panel);
    renderWithContainer(
        <WorkflowEditorLayout presenter={presenter} app={app} drawer={null} />,
        container
    );
    return presenter;
};

describe("WorkflowEditorLayout", () => {
    it("shows the skeleton while loading, without the model panel", () => {
        renderLayout({ status: "loading" });

        expect(screen.getByTestId("editor-loading")).toBeTruthy();
        expect(screen.queryByTestId("model-panel")).toBeNull();
    });

    it("shows the load error with Try again", () => {
        const presenter = renderLayout({ status: "failed", error: "Network down." });

        expect(screen.getByText("Could not load workflows")).toBeTruthy();
        expect(screen.getByText("Network down.")).toBeTruthy();
        expect(screen.queryByTestId("model-panel")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        expect(presenter.retry).toHaveBeenCalledTimes(1);
    });

    it("shows the no-permission state", () => {
        renderLayout({ status: "noAccess" });

        expect(screen.getByText("You don't have access to workflows")).toBeTruthy();
        expect(screen.queryByTestId("model-panel")).toBeNull();
    });

    it("shows only the panel when no model is open", () => {
        renderLayout();

        expect(screen.getByTestId("model-panel")).toBeTruthy();
        expect(screen.getByTestId("icon-article")).toBeTruthy();
        expect(screen.queryByText("Create workflow")).toBeNull();
        expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    });

    it("lays out the model panel and the workflow in the app-admin split view", () => {
        renderLayout({ detail: "loading" });

        const left = document.getElementById("leftPanel") as HTMLElement;
        const right = document.getElementById("rightPanel") as HTMLElement;
        expect(left.contains(screen.getByTestId("model-panel"))).toBe(true);
        expect(right.contains(screen.getByTestId("editor-detail-loading"))).toBe(true);
    });

    it("shows a skeleton on the right while a model's workflow loads", () => {
        renderLayout({ detail: "loading" });

        expect(screen.getByTestId("editor-detail-loading")).toBeTruthy();
        expect(screen.getByTestId("model-panel")).toBeTruthy();
    });

    it("shows the no-workflow state and creates a workflow", () => {
        const presenter = renderLayout({
            detail: "empty",
            empty: {
                title: "Article has no workflow",
                description:
                    "Add a workflow to require a review before Article content can be published."
            }
        });

        expect(screen.getByText("Article has no workflow")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Create workflow" }));
        expect(presenter.createWorkflow).toHaveBeenCalledTimes(1);
    });

    it("wires the header to the presenter", () => {
        const presenter = renderLayout({ detail: "workflow", header: HEADER });

        expect(screen.getByText("Unsaved changes", { selector: "span" })).toBeTruthy();

        fireEvent.click(screen.getByText("Article review"));
        const nameInput = screen.getByDisplayValue("Article review");
        fireEvent.change(nameInput, { target: { value: "Article sign-off" } });
        fireEvent.keyDown(nameInput, { key: "Enter" });
        expect(presenter.setName).toHaveBeenCalledWith("Article sign-off");

        fireEvent.click(screen.getByRole("button", { name: "Save" }));
        expect(presenter.save).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole("button", { name: "Delete workflow" }));
        expect(presenter.requestDelete).toHaveBeenCalledTimes(1);
    });

    it("wires the model panel to the panel presenter and the editor", () => {
        const panel = new FakeModelPanelPresenter(
            createModelPanelVm({ hasMore: true, error: "Could not load workflows" })
        );
        const presenter = renderLayout({}, panel);

        fireEvent.change(screen.getByPlaceholderText("Search models"), {
            target: { value: "art" }
        });
        expect(panel.setSearch).toHaveBeenCalledWith("art");

        fireEvent.click(screen.getByText("Article"));
        expect(presenter.selectModel).toHaveBeenCalledWith("article");

        fireEvent.click(screen.getByRole("button", { name: "Load more" }));
        expect(panel.loadMore).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        expect(panel.retry).toHaveBeenCalledTimes(1);
    });

    it("shows the panel with the app's label and no search for the Website Builder", () => {
        const panel = new FakeModelPanelPresenter(
            createModelPanelVm({ label: "Website Builder", showSearch: false })
        );
        renderLayout({}, panel);

        expect(screen.getByText("Website Builder")).toBeTruthy();
        expect(screen.queryByPlaceholderText("Search models")).toBeNull();
    });
});
