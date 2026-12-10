// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import type { CopyEditorVm, ICopyEditorPresenter } from "../CopyEditor/abstractions.js";
import { OriginalTitles } from "../CopyEditor/OriginalTitles.js";
import { CopyProgressStrip } from "./CopyProgressStrip.js";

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
    editable: true,
    readOnlyReason: null,
    filter: "all",
    progress: { nodes: 6, translated: 3, percent: 50 },
    flagCounts: [
        { text: "Needs translation", variant: "warning-light", count: 2 },
        { text: "Missing translation", variant: "destructive-light", count: 1 }
    ],
    publishesAtFull: false,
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

const renderStrip = (vm: CopyEditorVm) => {
    const presenter = { vm, selectFlagged: vi.fn() };
    render(
        <AdminUiProvider>
            <CopyProgressStrip presenter={presenter as unknown as ICopyEditorPresenter} />
        </AdminUiProvider>
    );
    return presenter;
};

const nextButton = (): HTMLButtonElement =>
    screen.getByRole("button", { name: /Next flagged/ }) as HTMLButtonElement;

describe("CopyProgressStrip", () => {
    it("renders nothing when the copy editor is not active", () => {
        renderStrip(vmOf({ active: false }));

        expect(screen.queryByText(/nodes translated/)).toBeNull();
        expect(screen.queryByRole("button", { name: /Next flagged/ })).toBeNull();
    });

    it("shows the progress and the flag counts", () => {
        renderStrip(vmOf());

        expect(screen.getByText("3 of 6 nodes translated")).toBeTruthy();
        expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("50");
        expect(screen.getByText("Needs translation · 2")).toBeTruthy();
        expect(screen.getByText("Missing translation · 1")).toBeTruthy();
    });

    it("leaves the bar out without nodes", () => {
        renderStrip(vmOf({ progress: null, flagCounts: [] }));

        expect(screen.queryByText(/nodes translated/)).toBeNull();
        expect(screen.queryByRole("progressbar")).toBeNull();
    });

    it("says it publishes by itself at 100% only in publish-when-translated mode", () => {
        renderStrip(vmOf({ publishesAtFull: true }));
        expect(screen.getByText("Publishes by itself at 100%")).toBeTruthy();
        cleanup();

        renderStrip(vmOf());
        expect(screen.queryByText("Publishes by itself at 100%")).toBeNull();
    });

    it("selects the next flagged node on click", () => {
        const presenter = renderStrip(vmOf());

        fireEvent.click(nextButton());

        expect(presenter.selectFlagged).toHaveBeenCalledWith("next");
    });

    it("disables Next flagged with its reason when nothing is flagged", () => {
        const presenter = renderStrip(vmOf({ nextFlaggedDisabledReason: "No flagged nodes." }));

        expect(nextButton().disabled).toBe(true);
        expect(screen.getByText("No flagged nodes.")).toBeTruthy();
        fireEvent.click(nextButton());
        expect(presenter.selectFlagged).not.toHaveBeenCalled();
    });
});
