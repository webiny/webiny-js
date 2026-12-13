import { createAbstraction } from "@webiny/feature/admin";
import type { WbPageData } from "~/admin/domain/WbPageData.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";

/**
 * The stored page: none stored, being read back, read back, not returned by the read (deleted or
 * not readable by the user), or the read failed.
 */
export type WbPagePickedState = "none" | "loading" | "found" | "missing" | "failed";

export interface WbPageFormVm {
    search: string;
    /** The last search's pages; empty after a failed search. */
    options: WbPageOption[];
    searching: boolean;
    /** The last search's error message. */
    searchError: string | null;
    picked: WbPageOption | null;
    pickedState: WbPagePickedState;
}

export interface WbPageFormInput {
    /** The stored `data.entryId`. */
    entryId: string | null;
    /** The menu's language: searches list its pages, and a read marks a page of another one. */
    language: string | null;
    onTargetTitle(title: string | null): void;
}

export interface IWbPageFormPresenter {
    vm: WbPageFormVm;
    /** Follows the stored page; called on mount and whenever the stored id or language changes. */
    init(input: WbPageFormInput): void;
    /** Searches 300 ms after the last call. */
    setSearch(text: string): void;
    /** Takes a searched page; returns the data to store. */
    pick(option: WbPageOption): WbPageData;
    dispose(): void;
}

export const WbPageFormPresenter = createAbstraction<IWbPageFormPresenter>(
    "NavigationMenusWb/WbPageFormPresenter"
);

export namespace WbPageFormPresenter {
    export type Interface = IWbPageFormPresenter;
    export type ViewModel = WbPageFormVm;
}
