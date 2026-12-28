import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { CopyLineVm } from "~/admin/presentation/LanguageCopies/abstractions.js";
import { CopyControls } from "./CopyControls.js";
import type { CopyControlsInput } from "./CopyControls.js";

const line = (extra: Partial<CopyLineVm> = {}): CopyLineVm =>
    ({
        syncMode: "manual",
        syncModeSelectOptions: [{ label: "Manual", value: "manual", disabled: false }],
        syncModeDisabled: false,
        syncModeNote: "line note",
        syncNowDisabledReason: "line reason",
        busy: false,
        ...extra
    }) as unknown as CopyLineVm;

const controls = (extra: Partial<CopyControlsInput> = {}): CopyControls =>
    CopyControls.from({
        line: line(),
        readOnlyReason: null,
        editable: true,
        dirty: false,
        sourceLanguageLabel: "Deutsch",
        ...extra
    });

describe("CopyControls", () => {
    it("has no sync mode without a line", () => {
        expect(controls({ line: null }).syncModeVm()).toBeNull();
    });

    it("takes the line's own values when editable", () => {
        expect(controls().syncModeVm()).toEqual({
            value: "manual",
            options: [{ label: "Manual", value: "manual", disabled: false }],
            disabled: false,
            note: "line note",
            syncNowDisabledReason: "line reason",
            busy: false
        });
    });

    it("takes the Sync now text from the line", () => {
        const vm = controls({ line: line({ syncNowText: "Syncing…" }) }).syncModeVm();
        expect(vm?.syncNowText).toBe("Syncing…");
    });

    it("disables the Select when the line or the editor is not editable", () => {
        expect(controls({ line: line({ syncModeDisabled: true }) }).syncModeVm()?.disabled).toBe(
            true
        );
        expect(controls({ editable: false }).syncModeVm()?.disabled).toBe(true);
    });

    it("lets the read-only reason win over the line's reasons", () => {
        const vm = controls({ readOnlyReason: "Read only.", editable: false }).syncModeVm();
        expect(vm?.note).toBe("Read only.");
        expect(vm?.syncNowDisabledReason).toBe("Read only.");
    });

    it("disables Restore with the read-only reason, then while dirty", () => {
        expect(controls().restoreDisabledReason()).toBeNull();
        expect(controls({ dirty: true }).restoreDisabledReason()).toBe(
            "Save or discard your changes first."
        );
        expect(
            controls({
                readOnlyReason: "Read only.",
                editable: false,
                dirty: true
            }).restoreDisabledReason()
        ).toBe("Read only.");
    });

    it("gives no Restore reason while saving", () => {
        expect(controls({ editable: false, dirty: true }).restoreDisabledReason()).toBeNull();
    });

    it("names the source language in the draft note, and drops it without a label", () => {
        const draft = line({
            syncMode: "draft",
            syncModeSelectOptions: [{ label: "Draft", value: "draft", disabled: false }]
        });

        expect(controls({ line: draft }).modeNote()).toBe("Changes from Deutsch arrive as a draft");
        expect(controls({ line: draft, sourceLanguageLabel: "" }).modeNote()).toBe(
            "Changes arrive as a draft"
        );
    });
});
