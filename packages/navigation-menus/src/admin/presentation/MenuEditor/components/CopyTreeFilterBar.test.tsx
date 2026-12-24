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

import { CopyTreeFilterBar } from "./CopyTreeFilterBar.js";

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
    const presenter = { vm, setFilter: vi.fn(), selectAllShown: vi.fn() };
    render(
        <AdminUiProvider>
            <CopyTreeFilterBar presenter={presenter as unknown as CopyEditorPresenter.Interface} />
        </AdminUiProvider>
    );
    return presenter;
};

describe("CopyTreeFilterBar", () => {
    it("renders nothing outside review mode", () => {
        renderBar(vmOf({ active: false, reviewActive: false, filterItems: [] }));

        expect(screen.queryByText("Flagged")).toBeNull();
    });

    it("offers All and Flagged only in an original", () => {
        const presenter = renderBar(
            vmOf({
                active: false,
                filterItems: ["all", "flagged"],
                flagCounts: [{ text: "Broken", variant: "destructive-light", count: 1 }]
            })
        );

        expect(screen.getByText("All")).toBeTruthy();
        expect(screen.queryByText("Changed by sync")).toBeNull();
        fireEvent.click(screen.getByText("Flagged"));
        expect(presenter.setFilter).toHaveBeenCalledWith("flagged");
    });

    it("hides in an original without flags under All", () => {
        renderBar(vmOf({ active: false, filterItems: ["all", "flagged"] }));

        expect(screen.queryByText("Flagged")).toBeNull();
    });

    it("stays in an original without flags while Flagged is on, so it can be turned off", () => {
        renderBar(vmOf({ active: false, filterItems: ["all", "flagged"], filter: "flagged" }));

        expect(screen.getByText("All")).toBeTruthy();
    });

    it("stays in a copy without flags", () => {
        renderBar(vmOf());

        expect(screen.getByText("Flagged")).toBeTruthy();
    });

    it("switches the mode", () => {
        const presenter = renderBar(vmOf());

        fireEvent.click(screen.getByText("Flagged"));
        expect(presenter.setFilter).toHaveBeenCalledWith("flagged");
        fireEvent.click(screen.getByText("Changed by sync"));
        expect(presenter.setFilter).toHaveBeenCalledWith("syncChanged");
    });

    it("has no Select all under All", () => {
        renderBar(vmOf());

        expect(screen.queryByRole("button", { name: /Select all/ })).toBeNull();
    });

    it("selects all shown nodes from Select all (n) under a filter", () => {
        const presenter = renderBar(vmOf({ filter: "flagged", selectAllCount: 3 }));

        fireEvent.click(screen.getByRole("button", { name: "Select all (3)" }));

        expect(presenter.selectAllShown).toHaveBeenCalledTimes(1);
    });

    it("has no Select all without checkable nodes", () => {
        renderBar(vmOf({ filter: "syncChanged", selectAllCount: null }));

        expect(screen.queryByRole("button", { name: /Select all/ })).toBeNull();
    });
});
