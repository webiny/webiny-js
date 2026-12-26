// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { autorun } from "mobx";
import { observable } from "mobx";
import type { ContentEntryFormPresenter } from "@webiny/app-headless-cms/presentation/contentEntries/form/abstractions.js";
import { createEntry } from "~/admin/testing/createEntry.js";
import { createFormVm } from "~/admin/testing/createFormVm.js";
import { CmsEntryUnsavedChanges } from "./CmsEntryUnsavedChanges.js";

const createUnsavedChanges = (isDirty: boolean) => {
    const form = {
        vm: createFormVm({ entry: createEntry(), isDirty })
    } as unknown as ContentEntryFormPresenter.Interface;
    return new CmsEntryUnsavedChanges(form);
};

describe("CmsEntryUnsavedChanges", () => {
    it("blocks Request review while the form has unsaved edits", () => {
        expect(createUnsavedChanges(true).getRequestBlockReason()).toBe(
            "Save your changes before requesting a review."
        );
    });

    it("does not block a clean form", () => {
        expect(createUnsavedChanges(false).getRequestBlockReason()).toBeNull();
    });

    it("does not re-run observers when the form vm changes but isDirty does not", () => {
        const vm = observable.box(createFormVm({ entry: createEntry(), isDirty: false }), {
            deep: false
        });
        const form = {
            get vm() {
                return vm.get();
            }
        } as unknown as ContentEntryFormPresenter.Interface;
        const unsavedChanges = new CmsEntryUnsavedChanges(form);
        let runs = 0;
        const dispose = autorun(() => {
            unsavedChanges.getRequestBlockReason();
            runs++;
        });

        vm.set(createFormVm({ entry: createEntry(), isDirty: false }));
        expect(runs).toBe(1);

        vm.set(createFormVm({ entry: createEntry(), isDirty: true }));
        expect(runs).toBe(2);

        dispose();
    });
});
