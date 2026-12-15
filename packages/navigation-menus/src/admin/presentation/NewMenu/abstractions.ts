import { createAbstraction } from "@webiny/feature/admin";
import type { IdentifierFeedbackVm } from "~/admin/presentation/IdentifierCheck/IdentifierFeedback.js";
import type { IdentifierState } from "~/admin/presentation/IdentifierCheck/IdentifierState.js";
import type { MenuLanguageOption } from "~/admin/presentation/MenuList/abstractions.js";

export interface NewMenuLanguageSelectOption {
    label: string;
    value: string;
}

export interface NewMenuViewModel {
    open: boolean;
    title: string;
    identifier: string;
    identifierEdited: boolean;
    identifierState: IdentifierState;
    identifierFeedback: IdentifierFeedbackVm;
    /** `null` is "Any language". */
    language: string | null;
    /** The languages to pick from, without "Any language". */
    languageOptions: MenuLanguageOption[];
    /** The language `Select` value; "Any language" is a marker value. */
    languageSelectValue: string;
    /** The language `Select` options: "Any language" first, then the languages. */
    languageSelectOptions: NewMenuLanguageSelectOption[];
    creating: boolean;
    error: string | null;
    canSubmit: boolean;
}

export interface INewMenuPresenter {
    vm: NewMenuViewModel;
    open(): void;
    close(): void;
    setTitle(title: string): void;
    setIdentifier(identifier: string): void;
    /** A language `Select` value; the "Any language" marker is `null`. */
    selectLanguage(value: string): void;
    /** The new menu's id; null when it failed. */
    submit(): Promise<string | null>;
}

export const NewMenuPresenter = createAbstraction<INewMenuPresenter>(
    "NavigationMenus/NewMenuPresenter"
);

export namespace NewMenuPresenter {
    export type Interface = INewMenuPresenter;
    export type ViewModel = NewMenuViewModel;
}
