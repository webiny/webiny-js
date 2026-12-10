import { createAbstraction } from "@webiny/feature/admin";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import type { IdentifierState } from "../../IdentifierCheck/IdentifierState.js";

export interface DuplicateMenuOpenInput {
    menuId: string;
    title: string;
}

export interface DuplicateMenuVm {
    open: boolean;
    title: string;
    identifier: string;
    identifierState: IdentifierState;
    duplicating: boolean;
    error: string | null;
    canSubmit: boolean;
}

export interface IDuplicateMenuPresenter {
    vm: DuplicateMenuVm;
    open(input: DuplicateMenuOpenInput): void;
    close(): void;
    setTitle(title: string): void;
    setIdentifier(value: string): void;
    /** The new group; null when it failed. */
    submit(): Promise<MenuGroupData | null>;
    dispose(): void;
}

export const DuplicateMenuPresenter = createAbstraction<IDuplicateMenuPresenter>(
    "NavigationMenus/DuplicateMenuPresenter"
);

export namespace DuplicateMenuPresenter {
    export type Interface = IDuplicateMenuPresenter;
    export type Vm = DuplicateMenuVm;
    export type OpenInput = DuplicateMenuOpenInput;
}
