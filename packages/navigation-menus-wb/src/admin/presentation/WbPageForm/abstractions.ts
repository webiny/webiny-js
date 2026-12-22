import { createAbstraction } from "@webiny/feature/admin";
import type { WbPageData } from "~/admin/domain/WbPageData.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";

/**
 * The stored page: none stored, being read back, read back, not returned by the read (deleted or
 * not readable by the user), or the read failed.
 */
export type WbPagePickedState = "none" | "loading" | "found" | "missing" | "failed";

/** An admin-ui AutoComplete option; `item` is what `optionRenderer` gets. */
export interface WbPageAutoCompleteOption {
    label: string;
    value: string;
    item?: WbPageOption;
}

export interface WbPageFormVm {
    search: string;
    /** The last search's pages; empty after a failed search. */
    options: WbPageOption[];
    searching: boolean;
    /** The last search's error message. */
    searchError: string | null;
    picked: WbPageOption | null;
    pickedState: WbPagePickedState;
    /**
     * The field's value: the stored id, shown as its own label while the read-back runs. The
     * AutoComplete takes the option's label again when the loading placeholder goes, so the title
     * replaces the id once the page is read.
     */
    fieldValue: string | undefined;
    /**
     * The searched pages, with the stored page first so the field shows it: the read-back page, or
     * the bare id when it cannot be read. Once the user searches, the stored page stays only when
     * the search returned it, so a failed or empty search shows its message instead.
     */
    fieldOptions: WbPageAutoCompleteOption[];
    /** The read-back or picked page; `null` unless `pickedState` is `"found"`. */
    found: WbPageOption | null;
}

export interface WbPageFormInput {
    /** The stored `data.entryId`. */
    entryId: string | null;
    /** The menu's language: searches list its pages, and a read marks a page of another one. */
    language: string | null;
    onTargetTitle(title: string | null): void;
}

export interface WbPageSelection {
    data: Partial<WbPageData>;
    /** The picked page's title; `null` without a picked page. */
    title: string | null;
}

export interface IWbPageFormPresenter {
    vm: WbPageFormVm;
    /** Follows the stored page; called on mount and whenever the stored id or language changes. */
    init(input: WbPageFormInput): void;
    /** Searches 300 ms after the last call. */
    setSearch(text: string): void;
    /** Takes a searched page; returns what to store. */
    pick(option: WbPageOption): WbPageSelection;
    /**
     * Takes the field's chosen value: picks its page, or stores no page when no option holds one.
     * Returns what to store; `null` when the value is the stored id.
     */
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
