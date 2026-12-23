import { createAbstraction } from "@webiny/feature/admin";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import type { IdentifierFeedbackVm } from "~/admin/presentation/IdentifierCheck/IdentifierFeedback.js";

export interface DuplicateMenuOpenInput {
    menuId: string;
    title: string;
}

export interface DuplicateMenuVm {
    open: boolean;
    title: string;
    newMenuTitle: string;
    identifier: string;
    identifierFeedback: IdentifierFeedbackVm;
    duplicating: boolean;
    alert: string | null;
    canSubmit: boolean;
}

export interface IDuplicateMenuPresenter {
    vm: DuplicateMenuVm;
    open(input: DuplicateMenuOpenInput): void;
    close(): void;
    setTitle(title: string): void;
    setIdentifier(value: string): void;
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
