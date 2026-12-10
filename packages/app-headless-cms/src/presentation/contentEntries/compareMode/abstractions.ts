import { createAbstraction } from "@webiny/feature/admin";
import type { FormModel } from "@webiny/app-admin";
import type { CmsContentEntryRevision } from "~/types.js";
import type { IEntryDiff } from "~/domain/contentEntry/diff/index.js";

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
    /** The baseline revision as a form, for the compare panel to render. */
    baselineForm: FormModel.FormVM | null;
    /** `null` while compare mode is off or the baseline has not loaded. */
    diff: IEntryDiff | null;
}

export interface ICompareModePresenter {
    vm: ICompareModeViewModel;
    enable(): void;
    disable(): void;
    toggle(): void;
    selectBaseline(revisionId: string): void;
    /** Turns compare mode off and forgets the loaded revisions. */
    dispose(): void;
}

export const CompareModePresenter =
    createAbstraction<ICompareModePresenter>("CmsCompareModePresenter");

export namespace CompareModePresenter {
    export type Interface = ICompareModePresenter;
    export type ViewModel = ICompareModeViewModel;
}
