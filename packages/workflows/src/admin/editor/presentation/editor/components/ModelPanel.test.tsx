// @vitest-environment jsdom
import React from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import type { ModelPanelVm } from "~/admin/editor/presentation/editor/abstractions.js";
import type { ModelRowVm } from "~/admin/editor/presentation/editor/abstractions.js";
import { renderWithAdminUi } from "~/admin/review/testing/renderWithAdminUi.js";
import { ModelPanel } from "./ModelPanel.js";
import type { ModelPanelProps } from "./ModelPanel.js";

const ARTICLE: ModelRowVm = {
    modelId: "article",
    name: "Article",
    subLine: "3 steps",
    bound: true,
    unsaved: true,
    active: true,
    actionsDisabled: false
};

const AUTHOR: ModelRowVm = {
    modelId: "author",
    name: "Author",
    subLine: "No workflow",
    bound: false,
    unsaved: false,
    active: false,
    actionsDisabled: false
};

const createPanel = (overrides: Partial<ModelPanelVm> = {}): ModelPanelVm => {
    return {
        label: "Content models",
        showSearch: true,
        search: "",
        showFilter: true,
        filter: "all",
        rows: [ARTICLE, AUTHOR],
        loading: false,
        loadingMore: false,
        hasMore: false,
        emptyText: null,
        error: null,
        ...overrides
    };
};

const createProps = (overrides: Partial<ModelPanelProps> = {}): ModelPanelProps => {
    return {
        panel: createPanel(),
        renderIcon: modelId => <span data-testid={`icon-${modelId}`} />,
        onSearch: vi.fn(),
        onFilter: vi.fn(),
        onSelect: vi.fn(),
        onCreateWorkflow: vi.fn(),
        onDeleteWorkflow: vi.fn(),
        onLoadMore: vi.fn(),
        onRetry: vi.fn(),
        ...overrides
    };
};

const rowOf = (name: string): HTMLElement => {
    return screen.getByText(name).closest("[role='button']") as HTMLElement;
};

const openMenu = (name: string): void => {
    const trigger = within(rowOf(name)).getByRole("button", { name: `Actions for ${name}` });
    fireEvent.keyDown(trigger, { key: "Enter" });
};

describe("ModelPanel", () => {
    it("renders the label, the rows, their sub lines and the app's icons", () => {
        renderWithAdminUi(<ModelPanel {...createProps()} />);

        expect(screen.getByText("Content models")).toBeTruthy();
        expect(within(rowOf("Article")).getByText("3 steps")).toBeTruthy();
        expect(within(rowOf("Author")).getByText("No workflow")).toBeTruthy();
        expect(within(rowOf("Article")).getByTestId("icon-article")).toBeTruthy();
        expect(within(rowOf("Author")).getByTestId("icon-author")).toBeTruthy();
    });

    it("runs the rows edge to edge, outside the padded controls", () => {
        renderWithAdminUi(<ModelPanel {...createProps()} />);

        const controls = document.querySelector('[data-role="model-panel-controls"]')!;
        expect(controls.contains(screen.getByText("Content models"))).toBe(true);
        expect(controls.contains(rowOf("Article"))).toBe(false);
        expect(rowOf("Article").querySelector(".pl-lg")).not.toBeNull();
    });

    it("marks the open row, the bound indicator and the Unsaved tag", () => {
        renderWithAdminUi(<ModelPanel {...createProps()} />);

        const article = rowOf("Article");
        expect(article.getAttribute("aria-current")).toBe("true");
        expect(within(article).getByText("Has a workflow")).toBeTruthy();
        expect(within(article).getByText("Unsaved")).toBeTruthy();
        expect(within(article).getByLabelText("Unsaved changes")).toBeTruthy();

        const author = rowOf("Author");
        expect(author.getAttribute("aria-current")).toBeNull();
        expect(within(author).queryByText("Has a workflow")).toBeNull();
        expect(within(author).queryByText("Unsaved")).toBeNull();
    });

    it("selects a model on a row click", () => {
        const props = createProps();
        renderWithAdminUi(<ModelPanel {...props} />);

        fireEvent.click(screen.getByText("Author"));

        expect(props.onSelect).toHaveBeenCalledTimes(1);
        expect(props.onSelect).toHaveBeenCalledWith("author");
    });

    it("selects a model with the keyboard", () => {
        const props = createProps();
        renderWithAdminUi(<ModelPanel {...props} />);

        fireEvent.keyDown(rowOf("Author"), { key: "Enter" });

        expect(props.onSelect).toHaveBeenCalledWith("author");
    });

    it("reports every change of the search input", () => {
        const props = createProps();
        renderWithAdminUi(<ModelPanel {...props} />);

        fireEvent.change(screen.getByPlaceholderText("Search models"), {
            target: { value: "art" }
        });

        expect(props.onSearch).toHaveBeenCalledWith("art");
    });

    it("shows the current search text", () => {
        renderWithAdminUi(
            <ModelPanel {...createProps({ panel: createPanel({ search: "auth" }) })} />
        );

        expect(screen.getByDisplayValue("auth")).toBeTruthy();
    });

    it("has no search input when the app shows none (Website Builder)", () => {
        renderWithAdminUi(
            <ModelPanel {...createProps({ panel: createPanel({ showSearch: false }) })} />
        );

        expect(screen.queryByPlaceholderText("Search models")).toBeNull();
    });

    it("shows Load more only while there are more models and calls it", () => {
        const { unmount } = renderWithAdminUi(<ModelPanel {...createProps()} />);
        expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
        unmount();

        const shown = createProps({ panel: createPanel({ hasMore: true }) });
        renderWithAdminUi(<ModelPanel {...shown} />);
        fireEvent.click(screen.getByRole("button", { name: "Load more" }));

        expect(shown.onLoadMore).toHaveBeenCalledTimes(1);
    });

    it("disables Load more while the next page loads", () => {
        const panel = createPanel({ hasMore: true, loadingMore: true });
        renderWithAdminUi(<ModelPanel {...createProps({ panel })} />);

        const button = screen.getByRole("button", { name: "Load more" });
        expect(button.getAttribute("aria-disabled")).toBe("true");
    });

    it("shows the empty text instead of the rows", () => {
        const panel = createPanel({ rows: [], emptyText: "No models match “zzz”." });
        renderWithAdminUi(<ModelPanel {...createProps({ panel })} />);

        expect(screen.getByText("No models match “zzz”.")).toBeTruthy();
        expect(screen.queryByText("Article")).toBeNull();
    });

    it("draws the search icon at the start of the search input", () => {
        renderWithAdminUi(<ModelPanel {...createProps()} />);

        const input = screen.getByPlaceholderText("Search models");
        expect(input.parentElement?.querySelector("svg")).not.toBeNull();
    });

    it("shows skeleton rows while loading", () => {
        const panel = createPanel({ rows: [], loading: true });
        renderWithAdminUi(<ModelPanel {...createProps({ panel })} />);

        expect(screen.getByTestId("model-panel-loading")).toBeTruthy();
        expect(screen.queryByText("Article")).toBeNull();
    });

    it("shows a failed search or page under the rows with Try again", () => {
        const props = createProps({ panel: createPanel({ error: "Could not load workflows" }) });
        renderWithAdminUi(<ModelPanel {...props} />);

        expect(
            within(screen.getByRole("alert")).getByText("Could not load workflows")
        ).toBeTruthy();
        expect(screen.getByText("Article")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        expect(props.onRetry).toHaveBeenCalledTimes(1);
    });

    it("shows no error block while nothing failed", () => {
        renderWithAdminUi(<ModelPanel {...createProps()} />);

        expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    });

    it("filters the models with the Workflow control: All, With and Without", () => {
        const props = createProps();
        renderWithAdminUi(<ModelPanel {...props} />);

        const group = screen.getByRole("radiogroup", { name: "Workflow" });
        expect(within(group).getByRole("radio", { name: "All" }).getAttribute("aria-checked")).toBe(
            "true"
        );

        fireEvent.click(within(group).getByRole("radio", { name: "With" }));
        fireEvent.click(within(group).getByRole("radio", { name: "Without" }));

        expect(props.onFilter).toHaveBeenNthCalledWith(1, "with");
        expect(props.onFilter).toHaveBeenNthCalledWith(2, "without");
    });

    it("shows the current filter as the checked option", () => {
        renderWithAdminUi(
            <ModelPanel {...createProps({ panel: createPanel({ filter: "without" }) })} />
        );

        const radio = screen.getByRole("radio", { name: "Without" });
        expect(radio.getAttribute("aria-checked")).toBe("true");
    });

    it("has no filter control when the app shows none (Website Builder)", () => {
        renderWithAdminUi(
            <ModelPanel {...createProps({ panel: createPanel({ showFilter: false }) })} />
        );

        expect(screen.queryByRole("radiogroup", { name: "Workflow" })).toBeNull();
    });

    it("offers Delete workflow in the menu of a model with a workflow", () => {
        const props = createProps();
        renderWithAdminUi(<ModelPanel {...props} />);

        openMenu("Article");
        expect(screen.queryByRole("menuitem", { name: "Create workflow" })).toBeNull();
        // The item's onClick sits on its inner element, so click the label.
        fireEvent.click(screen.getByText("Delete workflow"));

        expect(props.onDeleteWorkflow).toHaveBeenCalledWith("article");
        expect(props.onSelect).not.toHaveBeenCalled();
    });

    it("offers Create workflow in the menu of a model without a workflow", () => {
        const props = createProps();
        renderWithAdminUi(<ModelPanel {...props} />);

        openMenu("Author");
        expect(screen.queryByRole("menuitem", { name: "Delete workflow" })).toBeNull();
        // The item's onClick sits on its inner element, so click the label.
        fireEvent.click(screen.getByText("Create workflow"));

        expect(props.onCreateWorkflow).toHaveBeenCalledWith("author");
        expect(props.onSelect).not.toHaveBeenCalled();
    });

    it("disables the row menu while a save or a dialog action runs", () => {
        const rows = [{ ...ARTICLE, actionsDisabled: true }];
        renderWithAdminUi(<ModelPanel {...createProps({ panel: createPanel({ rows }) })} />);

        const trigger = screen.getByRole("button", { name: "Actions for Article" });
        expect(
            trigger.hasAttribute("disabled") || trigger.getAttribute("aria-disabled")
        ).toBeTruthy();
    });
});
