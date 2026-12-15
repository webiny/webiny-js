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
    reviewActive: true,
    filterItems: ["all", "flagged", "syncChanged"],
    editable: true,
    readOnlyReason: null,
    filter: "all",
    progress: { nodes: 6, translated: 3, percent: 50 },
    flagCounts: [
        { text: "Needs translation", variant: "warning-light", count: 2 },
        { text: "Missing translation", variant: "destructive-light", count: 1 }
    ],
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

const originalVm = (overrides: Partial<CopyEditorVm> = {}): CopyEditorVm =>
    vmOf({
        active: false,
        filterItems: ["all", "flagged"],
        editable: false,
        progress: null,
        flagCounts: [{ text: "Broken", variant: "destructive-light", count: 1 }],
        sourceLanguageLabel: "",
        ...overrides
    });

const renderStrip = (vm: CopyEditorVm) => {
    const presenter = { vm, selectFlagged: vi.fn() };
    render(
        <AdminUiProvider>
            <CopyProgressStrip presenter={presenter as unknown as CopyEditorPresenter.Interface} />
        </AdminUiProvider>
    );
    return presenter;
};

const nextButton = (): HTMLButtonElement =>
    screen.getByRole<HTMLButtonElement>("button", { name: /Next flagged/ });

describe("CopyProgressStrip", () => {
    it("renders nothing outside review mode, such as in a revision view", () => {
        renderStrip(vmOf({ active: false, reviewActive: false }));

        expect(screen.queryByText(/nodes translated/)).toBeNull();
        expect(screen.queryByRole("button", { name: /Next flagged/ })).toBeNull();
    });

    it("shows the flag Tags and Next flagged in an original, without bar or note", () => {
        const presenter = renderStrip(originalVm());

        expect(screen.getByText("Broken · 1")).toBeTruthy();
        expect(screen.queryByRole("progressbar")).toBeNull();
        expect(screen.queryByText(/nodes translated/)).toBeNull();
        expect(nextButton().getAttribute("aria-keyshortcuts")).toBe("J");
        fireEvent.click(nextButton());
        expect(presenter.selectFlagged).toHaveBeenCalledWith("next");
    });

    it("renders nothing in an original without flags", () => {
        renderStrip(originalVm({ flagCounts: [], nextFlaggedDisabledReason: "No flagged nodes." }));

        expect(screen.queryByRole("button", { name: /Next flagged/ })).toBeNull();
    });

    it("keeps the strip of a copy without flags", () => {
        renderStrip(vmOf({ flagCounts: [], nextFlaggedDisabledReason: "No flagged nodes." }));

        expect(screen.getByRole("progressbar")).toBeTruthy();
        expect(nextButton().disabled).toBe(true);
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

    it("shows the mode note at the end of the strip, after the spacer", () => {
        renderStrip(vmOf({ modeNote: "Publishes by itself at 100%" }));

        const note = screen.getByText("Publishes by itself at 100%");
        const spacer = note.previousElementSibling;
        expect(spacer?.className).toContain("ml-auto");
        expect(note.nextElementSibling?.contains(nextButton())).toBe(true);
    });

    it("shows no note without one", () => {
        renderStrip(vmOf());

        expect(screen.queryByText(/Publishes by itself/)).toBeNull();
    });

    it("lays the bar, the tags and the controls out as one wrapping row", () => {
        renderStrip(vmOf({ modeNote: "Changes arrive as a draft" }));

        const row: HTMLElement | null = screen
            .getByText("Needs translation · 2")
            .closest(".flex-wrap");
        expect(row).not.toBeNull();
        expect(row?.contains(nextButton())).toBe(true);
        expect(row?.contains(screen.getByRole("progressbar"))).toBe(true);
        expect(row?.contains(screen.getByText("Needs translation · 2"))).toBe(true);
    });

    it("caps the bar at a token width inside the row and pads the strip like the panels", () => {
        renderStrip(vmOf());

        const row: HTMLElement | null = screen
            .getByText("Needs translation · 2")
            .closest(".flex-wrap");
        const barWrapper: HTMLElement | null | undefined =
            screen.getByRole("progressbar").parentElement;
        expect(barWrapper?.className).toContain("w-80");
        expect(barWrapper?.className.split(" ")).not.toContain("w-full");
        expect(barWrapper?.parentElement).toBe(row);
        expect(row?.className).toContain("px-lg");
    });

    it("announces J on Next flagged and hides the key cap from the name", () => {
        renderStrip(vmOf());

        expect(nextButton().getAttribute("aria-keyshortcuts")).toBe("J");
        expect(nextButton().querySelector("kbd")?.getAttribute("aria-hidden")).toBe("true");
        expect(nextButton().textContent).toContain("Next flagged");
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
