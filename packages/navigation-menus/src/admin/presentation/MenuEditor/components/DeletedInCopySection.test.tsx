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

import { DeletedInCopySection } from "./DeletedInCopySection.js";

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

const tombstone = (
    id: string,
    title: string,
    titleIsTypeLabel = false,
    restorePending = false
) => ({
    id,
    title,
    titleIsTypeLabel,
    restorePending
});

const renderSection = (vm: CopyEditorVm) => {
    const presenter = { vm, restore: vi.fn(async () => undefined) };
    render(
        <AdminUiProvider>
            <DeletedInCopySection
                presenter={presenter as unknown as CopyEditorPresenter.Interface}
            />
        </AdminUiProvider>
    );
    return presenter;
};

const button = (name: string): HTMLButtonElement =>
    screen.getByRole<HTMLButtonElement>("button", { name });

describe("DeletedInCopySection", () => {
    it("is hidden without tombstones", () => {
        renderSection(vmOf());

        expect(screen.queryByText(/Deleted in this copy/)).toBeNull();
    });

    it("is hidden when the copy editor is not active", () => {
        renderSection(vmOf({ active: false, tombstones: [tombstone("a", "About")] }));

        expect(screen.queryByText(/Deleted in this copy/)).toBeNull();
    });

    it("lists the tombstones and restores one", () => {
        const presenter = renderSection(
            vmOf({ tombstones: [tombstone("a", "About"), tombstone("b", "Group", true)] })
        );

        expect(screen.getByText("Deleted in this copy (2)")).toBeTruthy();
        expect(screen.getByText("About")).toBeTruthy();
        expect(screen.getByText("Group")).toBeTruthy();
        expect(screen.getAllByText("Deleted in this copy")).toHaveLength(2);
        fireEvent.click(screen.getAllByRole("button", { name: "Restore" })[1]);
        expect(presenter.restore).toHaveBeenCalledWith(["b"]);
    });

    it("shows a restore-pending tombstone with Restore pending and no Restore button", () => {
        renderSection(
            vmOf({
                tombstones: [tombstone("a", "About", false, true), tombstone("b", "News")]
            })
        );

        expect(screen.getByText("Deleted in this copy (2)")).toBeTruthy();
        expect(screen.getByText("About")).toBeTruthy();
        expect(screen.getAllByText("Restore pending")).toHaveLength(1);
        expect(screen.getByText("Restore pending").closest(".bg-neutral-muted")).not.toBeNull();
        expect(screen.getAllByText("Deleted in this copy")).toHaveLength(1);
        expect(screen.getAllByRole("button", { name: "Restore" })).toHaveLength(1);
        expect(screen.queryByRole("button", { name: "Restore all" })).toBeNull();
    });

    it("mutes the type label of an untitled restore-pending tombstone", () => {
        renderSection(vmOf({ tombstones: [tombstone("a", "Link", true, true)] }));

        expect(screen.getByText("Link").className).toContain("text-neutral-strong");
    });

    it("stays while only restore-pending tombstones are left", () => {
        renderSection(vmOf({ tombstones: [tombstone("a", "About", false, true)] }));

        expect(screen.getByText("Deleted in this copy (1)")).toBeTruthy();
        expect(screen.getByText("Restore pending")).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Restore" })).toBeNull();
    });

    it("sends only the tombstones not restore pending with Restore all", () => {
        const presenter = renderSection(
            vmOf({
                tombstones: [
                    tombstone("a", "About"),
                    tombstone("b", "News", false, true),
                    tombstone("c", "Blog")
                ]
            })
        );

        fireEvent.click(button("Restore all"));

        expect(presenter.restore).toHaveBeenCalledWith(["a", "c"]);
    });

    it("has Restore all from two tombstones", () => {
        const presenter = renderSection(
            vmOf({ tombstones: [tombstone("a", "About"), tombstone("b", "News")] })
        );

        fireEvent.click(button("Restore all"));

        expect(presenter.restore).toHaveBeenCalledWith(["a", "b"]);
    });

    it("has no Restore all for one tombstone", () => {
        renderSection(vmOf({ tombstones: [tombstone("a", "About")] }));

        expect(screen.queryByRole("button", { name: "Restore all" })).toBeNull();
    });

    it("disables Restore with the reason", () => {
        const presenter = renderSection(
            vmOf({
                tombstones: [tombstone("a", "About")],
                restoreDisabledReason: "Save or discard your changes first."
            })
        );

        expect(button("Restore").disabled).toBe(true);
        expect(screen.getByText("Save or discard your changes first.")).toBeTruthy();
        fireEvent.click(button("Restore"));
        expect(presenter.restore).not.toHaveBeenCalled();
    });

    it("disables Restore without a reason while saving or restoring", () => {
        renderSection(vmOf({ tombstones: [tombstone("a", "About")], editable: false }));
        expect(button("Restore").disabled).toBe(true);
        cleanup();

        renderSection(vmOf({ tombstones: [tombstone("a", "About")], restoring: true }));
        expect(button("Restore").disabled).toBe(true);
    });
});
