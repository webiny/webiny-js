import { createAbstraction } from "@webiny/feature/admin";
import type { WbPageData } from "~/admin/domain/WbPageData.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";

export type WbPagePickedState = "none" | "loading" | "found" | "missing" | "failed";

export interface WbPageAutoCompleteOption {
    label: string;
    value: string;
    item?: WbPageOption;
}

export interface WbPageFormVm {
    searching: boolean;
    searchError: string | null;
    pickedState: WbPagePickedState;
    /*
     * The AutoComplete takes the option's label again only when the loading placeholder goes, so
     * the title replaces the id once the page is read.
     */
    fieldValue: string | undefined;
    /*
     * Once the user searches, the stored page stays only when the search returned it, so a failed
     * or empty search shows its message.
     */
    fieldOptions: WbPageAutoCompleteOption[];
    found: WbPageOption | null;
}

export interface WbPageFormInput {
    entryId: string | null;
    language: string | null;
    onTargetTitle(title: string | null): void;
}

export interface WbPageSelection {
    data: Partial<WbPageData>;
    title: string | null;
}

export interface IWbPageFormPresenter {
    vm: WbPageFormVm;
    init(input: WbPageFormInput): void;
    setSearch(text: string): void;
    pick(option: WbPageOption): WbPageSelection;
    select(value: string): WbPageSelection | null;
    dispose(): void;
}

export const WbPageFormPresenter = createAbstraction<IWbPageFormPresenter>(
    "NavigationMenusWb/WbPageFormPresenter"
);

export namespace WbPageFormPresenter {
    export type Interface = IWbPageFormPresenter;
    export type ViewModel = WbPageFormVm;
}
