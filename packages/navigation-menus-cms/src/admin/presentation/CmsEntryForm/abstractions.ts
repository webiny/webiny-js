import { createAbstraction } from "@webiny/feature/admin";
import type { CmsEntryData } from "~/admin/domain/CmsEntryData.js";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";

export type CmsEntryPickedState = "none" | "loading" | "found" | "missing" | "failed";

export interface CmsEntryAutoCompleteOption {
    label: string;
    value: string;
    item?: CmsEntryOption;
}

export interface CmsEntryFormVm {
    searching: boolean;
    searchError: string | null;
    pickedState: CmsEntryPickedState;
    modelMissing: boolean;
    /*
     * The AutoComplete takes the option's label again only when the loading placeholder goes, so
     * the title replaces the id once the entry is read.
     */
    fieldValue: string | undefined;
    /*
     * Once the user searches, the stored entry stays only when the search returned it, so a failed
     * or empty search shows its message.
     */
    fieldOptions: CmsEntryAutoCompleteOption[];
    found: CmsEntryOption | null;
}

export interface CmsEntryFormInput {
    modelId: string | null;
    entryId: string | null;
    onTargetTitle(title: string | null): void;
}

export interface CmsEntrySelection {
    data: Partial<CmsEntryData>;
    title: string | null;
}

export interface ICmsEntryFormPresenter {
    vm: CmsEntryFormVm;
    init(input: CmsEntryFormInput): void;
    setSearch(text: string): void;
    pick(option: CmsEntryOption): CmsEntrySelection;
    select(value: string): CmsEntrySelection | null;
    setModel(modelId: string): CmsEntryData;
    setModelMissing(missing: boolean): void;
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
