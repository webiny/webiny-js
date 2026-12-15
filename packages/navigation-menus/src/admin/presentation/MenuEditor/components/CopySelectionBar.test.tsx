// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import type { CopyEditorVm } from "~/admin/presentation/MenuEditor/CopyEditor/abstractions.js";
import type { CopyEditorPresenter } from "~/admin/presentation/MenuEditor/CopyEditor/abstractions.js";
import { OriginalTitles } from "~/admin/presentation/MenuEditor/CopyEditor/OriginalTitles.js";

import { CopySelectionBar } from "./CopySelectionBar.js";

beforeAll(() => {
    globalThis.ResizeObserver ??= class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };
});

afterEach(cleanup);

const vmOf = (overrides: Partial<CopyEditorVm> = {}): CopyEditorVm => ({
    active: true,
    reviewActive: true,
    filterItems: ["all", "flagged", "syncChanged"],
    editable: true,
    readOnlyReason: null,
    filter: "all",
    progress: null,
    flagCounts: [],
    modeNote: null,
    nextFlaggedDisabledReason: null,
    flaggedPosition: null,
    selectedIds: [],
    checkableIds: [],
    mutedIds: [],
    canMarkTranslated: false,
    canMarkReviewed: false,
    selectAllCount: null,
    syncMode: null,
    tombstones: [],
    restoreDisabledReason: null,
    restoring: false,
    originalTitles: OriginalTitles.empty(),
    sourceLanguageLabel: "English",
    ...overrides
});

const renderBar = (vm: CopyEditorVm) => {
    const presenter = {
        vm,
        markTranslated: vi.fn(),
        markReviewed: vi.fn(),
        clearSelection: vi.fn()
    };
    render(
        <AdminUiProvider>
            <CopySelectionBar presenter={presenter as unknown as CopyEditorPresenter.Interface} />
        </AdminUiProvider>
    );
    return presenter;
};

const button = (name: string): HTMLButtonElement =>
    screen.getByRole<HTMLButtonElement>("button", { name });

describe("CopySelectionBar", () => {
    it("is hidden with nothing selected", () => {
        renderBar(vmOf());

        expect(screen.queryByText(/selected/)).toBeNull();
    });

    it("is hidden when the copy editor is not active", () => {
        renderBar(vmOf({ active: false, selectedIds: ["a"] }));

        expect(screen.queryByText(/selected/)).toBeNull();
    });

    it("shows the count and marks the selected nodes", () => {
        const presenter = renderBar(
            vmOf({ selectedIds: ["a", "b"], canMarkTranslated: true, canMarkReviewed: true })
        );

        expect(screen.getByText("2 selected")).toBeTruthy();
        fireEvent.click(button("Mark as translated"));
        expect(presenter.markTranslated).toHaveBeenCalledWith(["a", "b"]);
        fireEvent.click(button("Mark as reviewed"));
        expect(presenter.markReviewed).toHaveBeenCalledWith(["a", "b"]);
    });

    it("disables the marks that do not apply", () => {
        renderBar(vmOf({ selectedIds: ["a"], canMarkTranslated: true, canMarkReviewed: false }));

        expect(button("Mark as translated").disabled).toBe(false);
        expect(button("Mark as reviewed").disabled).toBe(true);
    });

    it("disables both marks while the editor is not editable", () => {
        renderBar(
            vmOf({
                selectedIds: ["a"],
                canMarkTranslated: true,
                canMarkReviewed: true,
                editable: false
            })
        );

        expect(button("Mark as translated").disabled).toBe(true);
        expect(button("Mark as reviewed").disabled).toBe(true);
    });

    it("clears the selection", () => {
        const presenter = renderBar(vmOf({ selectedIds: ["a"] }));

        fireEvent.click(button("Clear selection"));

        expect(presenter.clearSelection).toHaveBeenCalledTimes(1);
    });
});
