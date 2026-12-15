// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createDrawerSetup } from "~/admin/editor/testing/drawerPresenterKit.js";
import { createTwoRulesStep } from "~/admin/editor/testing/drawerPresenterKit.js";
import { editTeams } from "~/admin/editor/testing/drawerPresenterKit.js";
import { findFormFieldVm } from "~/admin/editor/testing/findFormFieldVm.js";

describe("StepDrawerPresenter: a save in flight (final wave 1)", () => {
    it("opens read-only during a save: fields are disabled, so nothing can be typed, and Done closes without applying", async () => {
        const { presenter, editor } = createDrawerSetup([createTwoRulesStep()], configured => {
            configured.editor.saving = true;
        });

        presenter.open("step-1");

        expect(presenter.vm.readOnly).toBe(true);
        expect(findFormFieldVm(presenter.vm.form, "title")?.disabled).toBe(true);
        // The drawer is read-only for the save, not for the step: no licence or teams notice.
        expect(presenter.vm.notice).toBeNull();
        presenter.vm.form?.setData(
            { ...presenter.vm.form.getData(), title: "Edited" },
            { dirty: true }
        );
        expect(presenter.vm.form?.isDirty).toBe(true);
        await presenter.done();
        expect(editor.updateStep).not.toHaveBeenCalled();
        expect(editor.closeStep).toHaveBeenCalledTimes(1);
    });

    it("becomes editable again when the save ends, and Done keeps the edit", async () => {
        const { presenter, editor } = createDrawerSetup([createTwoRulesStep()], configured => {
            configured.editor.saving = true;
        });
        presenter.open("step-1");

        editor.setSaving(false);

        expect(presenter.vm.readOnly).toBe(false);
        expect(findFormFieldVm(presenter.vm.form, "title")?.disabled).toBe(false);
        const form = presenter.vm.form;
        form?.setData({ ...form.getData(), title: "Edited" }, { dirty: true });
        await presenter.done();
        expect(editor.updateStep).toHaveBeenCalledTimes(1);
        expect(editor.updateStep.mock.calls[0][1]).toMatchObject({ title: "Edited" });
    });

    it("disables the fields when a save starts while the drawer is open and keeps what was typed", () => {
        const { presenter, editor } = createDrawerSetup([createTwoRulesStep()]);
        presenter.open("step-1");
        // The stored step holds `team-1`; the typed value differs from it.
        editTeams(presenter, ["team-1", "team-2"]);

        editor.setSaving(true);

        expect(findFormFieldVm(presenter.vm.form, "title")?.disabled).toBe(true);
        editor.setSaving(false);
        expect(presenter.vm.form?.getData().teams).toEqual(["team-1", "team-2"]);
        expect(presenter.vm.form?.isDirty).toBe(true);
    });
});

describe("StepDrawerPresenter: searches skipped while read-only (final wave 2)", () => {
    it("runs the team, user and member searches when the step becomes editable", () => {
        const { presenter, editor, referenceOptions } = createDrawerSetup(
            [createTwoRulesStep()],
            configured => {
                configured.editor.readOnly = true;
            }
        );
        presenter.open("step-1");
        expect(referenceOptions.searchTeams).not.toHaveBeenCalled();
        expect(referenceOptions.searchUsers).not.toHaveBeenCalled();
        expect(referenceOptions.searchTargetMembers).not.toHaveBeenCalled();

        editor.setReadOnly(false);

        expect(referenceOptions.searchTeams).toHaveBeenCalledWith("");
        expect(referenceOptions.searchUsers).toHaveBeenCalledWith("");
        expect(referenceOptions.searchTargetMembers).toHaveBeenCalledWith(["team-1"], "");
    });
});
