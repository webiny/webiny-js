import { createAbstraction } from "@webiny/feature/admin";
import type { CmsEntryData } from "~/admin/domain/CmsEntryData.js";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";

/**
 * The stored entry: none stored, being read back, read back, not returned by the read (deleted or
 * not readable by the user), or the read failed.
 */
export type CmsEntryPickedState = "none" | "loading" | "found" | "missing" | "failed";

/** An admin-ui AutoComplete option; `item` is what `optionRenderer` gets. */
export interface CmsEntryAutoCompleteOption {
    label: string;
    value: string;
    item?: CmsEntryOption;
}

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
    /**
     * The field's value: the stored id, shown as its own label while the read-back runs. The
     * AutoComplete takes the option's label again when the loading placeholder goes, so the title
     * replaces the id once the entry is read.
     */
    fieldValue: string | undefined;
    /**
     * The searched entries, with the stored entry first so the field shows it: the read-back entry,
     * or the bare id when it cannot be read. Once the user searches, the stored entry stays only
     * when the search returned it, so a failed or empty search shows its message instead.
     */
    fieldOptions: CmsEntryAutoCompleteOption[];
    /** The read-back or picked entry; `null` unless `pickedState` is `"found"`. */
    found: CmsEntryOption | null;
}

export interface CmsEntryFormInput {
    /** The stored `data.modelId`. */
    modelId: string | null;
    /** The stored `data.entryId`. */
    entryId: string | null;
    onTargetTitle(title: string | null): void;
}

export interface CmsEntrySelection {
    data: Partial<CmsEntryData>;
    /** The picked entry's title; `null` without a picked entry. */
    title: string | null;
}

export interface ICmsEntryFormPresenter {
    vm: CmsEntryFormVm;
    /** Follows the stored model and entry; called on mount and whenever either changes. */
    init(input: CmsEntryFormInput): void;
    /** Searches the model's entries 300 ms after the last call. */
    setSearch(text: string): void;
    /** Takes a searched entry; returns what to store. */
    pick(option: CmsEntryOption): CmsEntrySelection;
    /**
     * Takes the field's chosen value: picks its entry, or keeps only the model when no option
     * holds one. Returns what to store; `null` when the value is the stored id.
     */
    select(value: string): CmsEntrySelection | null;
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
