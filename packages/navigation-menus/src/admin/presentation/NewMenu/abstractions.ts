import { createAbstraction } from "@webiny/feature/admin";
import type { MenuLanguageOption } from "../MenuList/abstractions.js";

export interface NewMenuIdentifierMissing {
    kind: "missing";
}

export interface NewMenuIdentifierInvalid {
    kind: "invalid";
}

export interface NewMenuIdentifierChecking {
    kind: "checking";
}

export interface NewMenuIdentifierAvailable {
    kind: "available";
}

export interface NewMenuIdentifierTaken {
    kind: "taken";
    takenByTitle: string;
}

export interface NewMenuIdentifierError {
    kind: "error";
    message: string;
}

export type NewMenuIdentifierState =
    | NewMenuIdentifierMissing
    | NewMenuIdentifierInvalid
    | NewMenuIdentifierChecking
    | NewMenuIdentifierAvailable
    | NewMenuIdentifierTaken
    | NewMenuIdentifierError;

export interface NewMenuViewModel {
    open: boolean;
    title: string;
    identifier: string;
    identifierEdited: boolean;
    identifierState: NewMenuIdentifierState;
    /** `null` is "Any language". */
    language: string | null;
    /** The languages to pick from; "Any language" is the view's own first option. */
    languageOptions: MenuLanguageOption[];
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
    setLanguage(language: string | null): void;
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
