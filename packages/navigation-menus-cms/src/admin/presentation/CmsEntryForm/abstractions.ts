import { createAbstraction } from "@webiny/feature/admin";
import type { CmsEntryData } from "~/admin/domain/CmsEntryData.js";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";

/**
 * The stored entry: none stored, being read back, read back, not returned by the read (deleted or
 * not readable by the user), or the read failed.
 */
export type CmsEntryPickedState = "none" | "loading" | "found" | "missing" | "failed";

export interface CmsEntryFormVm {
    search: string;
    /** The last search's entries; empty after a failed search. */
    options: CmsEntryOption[];
    searching: boolean;
    /** The last search's error message. */
    searchError: string | null;
    picked: CmsEntryOption | null;
    pickedState: CmsEntryPickedState;
    /** The stored model is not among the described models. */
    modelMissing: boolean;
}

export interface CmsEntryFormInput {
    /** The stored `data.modelId`. */
    modelId: string | null;
    /** The stored `data.entryId`. */
    entryId: string | null;
    onTargetTitle(title: string | null): void;
}

export interface ICmsEntryFormPresenter {
    vm: CmsEntryFormVm;
    /** Follows the stored model and entry; called on mount and whenever either changes. */
    init(input: CmsEntryFormInput): void;
    /** Searches the model's entries 300 ms after the last call. */
    setSearch(text: string): void;
    /** Takes a searched entry; returns the data to store. */
    pick(option: CmsEntryOption): CmsEntryData;
    /** Takes another model: the entry and the search are cleared; returns the data to store. */
    setModel(modelId: string): CmsEntryData;
    /** Takes the form's finding on whether the stored model is gone. */
    setModelMissing(missing: boolean): void;
    /** Drops a gone model with its entry and the search; the form stores no data. */
    clearModel(): void;
    dispose(): void;
}

export const CmsEntryFormPresenter = createAbstraction<ICmsEntryFormPresenter>(
    "NavigationMenusCms/CmsEntryFormPresenter"
);

export namespace CmsEntryFormPresenter {
    export type Interface = ICmsEntryFormPresenter;
    export type ViewModel = CmsEntryFormVm;
}
