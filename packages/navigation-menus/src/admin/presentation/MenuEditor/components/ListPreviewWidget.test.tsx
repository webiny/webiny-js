// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import type { ListPreviewPresenter } from "~/admin/presentation/MenuEditor/ListPreview/abstractions.js";
import type { ListPreviewRow } from "~/admin/presentation/MenuEditor/ListPreview/abstractions.js";
import type { ListPreviewVm } from "~/admin/presentation/MenuEditor/ListPreview/abstractions.js";
import { ListPreviewWidget } from "./ListPreviewWidget.js";

vi.mock("@webiny/icons/visibility.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/refresh.svg", () => ({ ReactComponent: () => null }));

interface IFakePreview {
    vm: ListPreviewVm;
    load: Mock;
    openDialog: Mock;
    closeDialog: Mock;
}

const row = (index: number, extra: Partial<ListPreviewRow> = {}): ListPreviewRow => ({
    key: `row-${index}`,
    title: `Row ${index}`,
    url: `/row-${index}`,
    reason: null,
    ...extra
});

const VM: ListPreviewVm = {
    visible: true,
    requested: true,
    loading: false,
    rows: [row(1), row(2)],
    shown: 2,
    total: null,
    allRows: [row(1), row(2)],
    dialogOpen: false,
    title: "News",
    notReady: null,
    issues: [],
    generalIssues: [],
    queryError: null,
    failed: false,
    signal: { hasDataIssue: false, hasQueryError: false }
};

beforeAll(() => {
    globalThis.ResizeObserver ??= class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

const renderWidget = (overrides: Partial<ListPreviewVm> = {}, hideLoad = false): IFakePreview => {
    const preview: IFakePreview = {
        vm: { ...VM, ...overrides },
        load: vi.fn(),
        openDialog: vi.fn(),
        closeDialog: vi.fn()
    };
    render(
        <AdminUiProvider>
            <ListPreviewWidget
                preview={preview as unknown as ListPreviewPresenter.Interface}
                hideLoad={hideLoad}
            />
        </AdminUiProvider>
    );
    return preview;
};

describe("ListPreviewWidget", () => {
    it("renders nothing when not visible", () => {
        renderWidget({ visible: false });

        expect(screen.queryByText("Preview")).toBeNull();
    });

    it("is idle until the preview is loaded, with a Load preview button", () => {
        const all = [1, 2, 3, 4, 5, 6, 7].map(index => row(index));
        const preview = renderWidget({
            requested: false,
            rows: all.slice(0, 5),
            allRows: all,
            shown: 7
        });

        expect(
            screen.getByText("Load the preview to see what this list returns now.")
        ).toBeTruthy();
        expect(screen.queryByText("Row 1")).toBeNull();
        expect(screen.queryByText("Show all (7)")).toBeNull();
        expect(screen.queryByText("7 matching · read only")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Load preview" }));

        expect(preview.load).toHaveBeenCalledTimes(1);
    });

    it("shows the rows with their URLs and the matching count", () => {
        renderWidget();

        expect(screen.getByText("Preview")).toBeTruthy();
        expect(screen.getByText("2 matching · read only")).toBeTruthy();
        expect(screen.getByText("Row 1")).toBeTruthy();
        expect(screen.getByText("/row-1")).toBeTruthy();
        expect(screen.getByText("/row-2")).toBeTruthy();
    });

    it("shows the total count when the type counts", () => {
        renderWidget({ shown: 2, total: 40 });

        expect(screen.getByText("2 of 40 matching · read only")).toBeTruthy();
    });

    it("refreshes from the header action", () => {
        const preview = renderWidget();

        fireEvent.click(screen.getByRole("button", { name: "Refresh preview" }));

        expect(preview.load).toHaveBeenCalledTimes(1);
    });

    it("offers show all after the first rows", () => {
        const preview = renderWidget({
            rows: [1, 2, 3, 4, 5].map(index => row(index)),
            shown: 7
        });

        fireEvent.click(screen.getByText("Show all (7)"));

        expect(preview.openDialog).toHaveBeenCalledTimes(1);
    });

    it("has no show all when every row is shown", () => {
        renderWidget({
            rows: [1, 2, 3, 4, 5, 6, 7].map(index => row(index)),
            allRows: [1, 2, 3, 4, 5, 6, 7].map(index => row(index)),
            shown: 7
        });

        expect(screen.queryByText("Show all (7)")).toBeNull();
    });

    it("shows every row in a dialog titled with the node, the widget keeping its first rows", () => {
        const all = [1, 2, 3, 4, 5, 6, 7].map(index => row(index));
        renderWidget({ rows: all.slice(0, 5), allRows: all, shown: 7, dialogOpen: true });

        const dialog = screen.getByRole("dialog");
        expect(within(dialog).getByText("News · preview")).toBeTruthy();
        for (const item of all) {
            expect(within(dialog).getByText(item.title)).toBeTruthy();
            expect(within(dialog).getByText(item.url ?? "")).toBeTruthy();
        }
        expect(screen.getAllByText("Row 1")).toHaveLength(2);
        expect(screen.getAllByText("Row 6")).toHaveLength(1);
    });

    it("has no dialog while closed", () => {
        renderWidget({ allRows: [row(1)], dialogOpen: false });

        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("closes the dialog", () => {
        const preview = renderWidget({ allRows: [row(1)], dialogOpen: true });

        fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

        expect(preview.closeDialog).toHaveBeenCalledTimes(1);
    });

    it("names why a row has no URL", () => {
        renderWidget({
            rows: [
                row(1, { url: null, reason: "noUrl" }),
                row(2, { url: null, reason: "unsafeUrl" })
            ]
        });

        expect(screen.getByText("No URL")).toBeTruthy();
        expect(screen.getByText("Unsafe URL")).toBeTruthy();
    });

    it("explains a row without a URL in a tooltip on its tag", async () => {
        renderWidget({ rows: [row(1, { url: null, reason: "noUrl" })] });

        fireEvent.pointerMove(screen.getByText("No URL"));

        const tooltip = await screen.findByRole("tooltip", {}, { timeout: 2000 });
        expect(tooltip.textContent).toContain("This item has no URL.");
    });

    it("explains an unsafe URL in a tooltip on its tag", async () => {
        renderWidget({ rows: [row(1, { url: null, reason: "unsafeUrl" })] });

        fireEvent.pointerMove(screen.getByText("Unsafe URL"));

        const tooltip = await screen.findByRole("tooltip", {}, { timeout: 2000 });
        expect(tooltip.textContent).toContain("This item's URL isn't safe to link to.");
    });

    it("has no Load preview button when the form's Alert carries the action", () => {
        renderWidget({ requested: false }, true);

        expect(screen.queryByRole("button", { name: "Load preview" })).toBeNull();
        expect(
            screen.getByText("Load the preview to see what this list returns now.")
        ).toBeTruthy();
    });

    it("shows a loader while loading", () => {
        renderWidget({ loading: true });

        expect(screen.getByLabelText("Loading the preview")).toBeTruthy();
        expect(screen.queryByText("Row 1")).toBeNull();
    });

    it("says nothing matches without rows", () => {
        renderWidget({ rows: [], shown: 0 });

        expect(screen.getByText("Nothing matches yet.")).toBeTruthy();
    });

    it("says the preview could not load and keeps refresh", () => {
        const preview = renderWidget({ failed: true, rows: [] });

        expect(screen.getByText("Couldn't load the preview.")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Refresh preview" }));
        expect(preview.load).toHaveBeenCalledTimes(1);
    });

    it("reloads the preview from the Try again action of the error", () => {
        const preview = renderWidget({ failed: true, rows: [] });

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));

        expect(preview.load).toHaveBeenCalledTimes(1);
    });

    it.each([
        ["title", "Add a title to see a preview."],
        ["data", "Complete the form to see a preview."],
        ["both", "Add a title and complete the form to see a preview."]
    ] as const)("names what is missing when not ready (%s)", (notReady, text) => {
        renderWidget({
            rows: [],
            notReady,
            issues: [{ path: "nodes.n.title", code: "titleRequired", message: "Raw message." }]
        });

        expect(screen.getByText(text)).toBeTruthy();
        expect(screen.queryByText("Raw message.")).toBeNull();
    });

    it("asks to fix the marked fields and lists issues without a field", () => {
        renderWidget({
            rows: [],
            issues: [
                { path: "nodes.n.data.limit", code: "invalidData", message: "Too big." },
                { path: "nodes.n.data", code: "queryInvalid", message: "The query is invalid." }
            ],
            generalIssues: ["The query is invalid."]
        });

        expect(screen.getByText("Fix the marked fields to see a preview.")).toBeTruthy();
        expect(screen.getByText("The query is invalid.")).toBeTruthy();
        expect(screen.queryByText("Too big.")).toBeNull();
    });

    it("shows the query error's message", () => {
        renderWidget({ rows: [], queryError: "The field Region was removed." });

        expect(screen.getByText("The field Region was removed.")).toBeTruthy();
    });
});
