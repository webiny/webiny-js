import { createAbstraction } from "@webiny/feature/admin";
import type { FormModel } from "@webiny/app-admin";
import type { CmsContentEntryRevision } from "~/types.js";
import type { EntryDiff } from "~/domain/contentEntry/diff/index.js";
import type { IEntryChange } from "~/domain/contentEntry/diff/index.js";

export interface ICompareModeViewModel {
    /** True when an existing entry is open. A new entry has nothing to compare with. */
    available: boolean;
    enabled: boolean;
    /** Set while the baseline revision loads. */
    loading: boolean;
    error: string | null;
    /** The revision open in the editor. Its form, with unsaved changes, is the current side. */
    currentRevisionId: string | null;
    /** `null` when the entry has no other revision, or the user has not picked one yet. */
    baselineRevisionId: string | null;
    /** The revisions that can be the baseline: all but the open one, newest first. */
    baselineOptions: CmsContentEntryRevision[];
    /** The baseline revision as a form, to show it read-only. `null` until it has loaded. */
    baselineForm: FormModel.FormVM | null;
    /** `null` while compare mode is off or the baseline has not loaded. */
    diff: EntryDiff | null;
    /** True when both forms show only the fields that changed, and the containers above them. */
    changedOnly: boolean;
    /** Every change, in the order of the form. */
    changes: IEntryChange[];
    /** How many of `changes` are marked as viewed. */
    viewedCount: number;
    /** The change last gone to, when it is in `changes`. */
    activeChangeId: string | null;
    /** Its index in `changes`, or -1. */
    activeIndex: number;
    /** The form field the active change is shown at, or `null`. */
    activePath: string | null;
    /** The baseline field the active change is shown at, or `null`. */
    activeBaselinePath: string | null;
}

export interface ICompareModePresenter {
    vm: ICompareModeViewModel;
    enable(): void;
    disable(): void;
    toggle(): void;
    selectBaseline(revisionId: string): void;
    setChangedOnly(changedOnly: boolean): void;
    /** Makes the change the active one and moves the form to the field it is at. */
    goTo(changeId: string): void;
    /**
     * True when `restore()` can undo the change. A moved item cannot be put back on its own: its
     * old place depends on the items around it.
     */
    canRestore(change: IEntryChange): boolean;
    /**
     * Undoes a change in the form, as an unsaved edit: an edited field gets its old value back, a
     * removed item goes back to its old place, and an added item is removed.
     */
    restore(changeId: string): void;
    /**
     * True when the change is marked as viewed and has not changed since. Editing a viewed field
     * makes it a change to look at again.
     */
    isViewed(change: IEntryChange): boolean;
    /** Marks the changes, by id, as viewed or not. */
    setViewed(changeIds: string[], viewed: boolean): void;
    /**
     * Goes to the next change that is not viewed, or the first one after the last. When every
     * change is viewed, it goes through all of them.
     */
    next(): void;
    /** Goes to the previous change that is not viewed, like `next()` the other way. */
    previous(): void;
    /** Turns compare mode off and forgets the loaded revisions. */
    dispose(): void;
}

export const CompareModePresenter =
    createAbstraction<ICompareModePresenter>("CmsCompareModePresenter");

export namespace CompareModePresenter {
    export type Interface = ICompareModePresenter;
    export type ViewModel = ICompareModeViewModel;
}
