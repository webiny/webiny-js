// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { act } from "@testing-library/react";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import type { CopyEditorVm } from "~/admin/presentation/MenuEditor/CopyEditor/abstractions.js";
import type { CopySyncModeVm } from "~/admin/presentation/MenuEditor/CopyEditor/abstractions.js";
import type { CopyEditorPresenter } from "~/admin/presentation/MenuEditor/CopyEditor/abstractions.js";
import { OriginalTitles } from "~/admin/presentation/MenuEditor/CopyEditor/OriginalTitles.js";
import { CopySyncControls } from "./CopySyncControls.js";

vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));

const DIRTY_REASON = "Save or discard your changes first.";

beforeAll(() => {
    globalThis.ResizeObserver ??= class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };
    Element.prototype.scrollIntoView ??= () => undefined;
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.releasePointerCapture ??= () => undefined;
});

afterEach(cleanup);

const syncModeOf = (overrides: Partial<CopySyncModeVm> = {}): CopySyncModeVm => ({
    value: "draft",
    options: [
        { label: "Sync to draft", value: "draft", disabled: false },
        { label: "Publish when translated", value: "publishWhenTranslated", disabled: false }
    ],
    disabled: false,
    note: null,
    syncNowDisabledReason: null,
    busy: false,
    syncing: false,
    syncNowText: overrides.syncing ? "Syncing…" : "Sync now",
    ...overrides
});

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
    syncMode: syncModeOf(),
    tombstones: [],
    restoreDisabledReason: null,
    restoring: false,
    originalTitles: OriginalTitles.empty(),
    sourceLanguageLabel: "English",
    ...overrides
});

const renderControls = (vm: CopyEditorVm) => {
    const presenter = {
        vm,
        setSyncMode: vi.fn(async () => undefined),
        syncNow: vi.fn(async () => undefined)
    };
    render(
        <AdminUiProvider>
            <CopySyncControls presenter={presenter as unknown as CopyEditorPresenter.Interface} />
        </AdminUiProvider>
    );
    return presenter;
};

const syncNowButton = (): HTMLButtonElement =>
    screen.getByRole<HTMLButtonElement>("button", { name: "Sync now" });

const modeSelect = (): HTMLElement => screen.getByRole("combobox");

describe("CopySyncControls", () => {
    it("renders nothing when the copy editor is not active", () => {
        renderControls(vmOf({ active: false, syncMode: null }));

        expect(screen.queryByRole("combobox")).toBeNull();
        expect(screen.queryByRole("button", { name: "Sync now" })).toBeNull();
    });

    it("shows the mode and changes it", async () => {
        const presenter = renderControls(vmOf());

        expect(modeSelect().textContent).toContain("Sync to draft");
        act(() => {
            fireEvent.keyDown(modeSelect(), { key: "Enter" });
        });
        const option = await screen.findByRole("option", { name: "Publish when translated" });
        act(() => {
            fireEvent.keyDown(option, { key: "Enter" });
        });

        expect(presenter.setSyncMode).toHaveBeenCalledWith("publishWhenTranslated");
    });

    it("syncs now", () => {
        const presenter = renderControls(vmOf());

        fireEvent.click(syncNowButton());

        expect(presenter.syncNow).toHaveBeenCalledTimes(1);
    });

    it("disables Sync now with its reason while the editor is dirty, the mode stays enabled", () => {
        renderControls(
            vmOf({
                syncMode: syncModeOf({
                    note: "Publishing is unavailable with unsaved changes.",
                    syncNowDisabledReason: DIRTY_REASON,
                    options: [
                        { label: "Sync to draft", value: "draft", disabled: false },
                        {
                            label: "Publish when translated",
                            value: "publishWhenTranslated",
                            disabled: false
                        }
                    ]
                })
            })
        );

        expect(syncNowButton().disabled).toBe(true);
        expect(screen.getByText(DIRTY_REASON)).toBeTruthy();
        expect(screen.getByText("Publishing is unavailable with unsaved changes.")).toBeTruthy();
        expect(modeSelect().hasAttribute("disabled")).toBe(false);
    });

    it("disables both controls with the read-only reason", () => {
        renderControls(
            vmOf({
                editable: false,
                readOnlyReason: "No permission.",
                syncMode: syncModeOf({
                    disabled: true,
                    note: "No permission.",
                    syncNowDisabledReason: "No permission."
                })
            })
        );

        expect(syncNowButton().disabled).toBe(true);
        expect(modeSelect().hasAttribute("disabled")).toBe(true);
        expect(screen.getAllByText("No permission.").length).toBeGreaterThan(0);
    });

    it("disables both controls without a reason while saving", () => {
        renderControls(vmOf({ editable: false }));

        expect(syncNowButton().disabled).toBe(true);
        expect(modeSelect().hasAttribute("disabled")).toBe(true);
    });

    it("shows Syncing… on a disabled button while the sync runs", () => {
        renderControls(vmOf({ syncMode: syncModeOf({ busy: true, syncing: true }) }));

        const button = screen.getByRole<HTMLButtonElement>("button", { name: "Syncing…" });
        expect(button.disabled).toBe(true);
        expect(screen.queryByRole("button", { name: "Sync now" })).toBeNull();
    });

    it("keeps Sync now while only a mode change runs", () => {
        renderControls(vmOf({ syncMode: syncModeOf({ busy: true }) }));

        expect(syncNowButton().disabled).toBe(true);
        expect(screen.queryByRole("button", { name: "Syncing…" })).toBeNull();
    });

    it("disables both controls while a change or a sync runs", () => {
        renderControls(vmOf({ syncMode: syncModeOf({ busy: true }) }));

        expect(syncNowButton().disabled).toBe(true);
        expect(modeSelect().hasAttribute("disabled")).toBe(true);
    });
});
