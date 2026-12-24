import { createAbstraction } from "@webiny/feature/admin";
import type { IdentifierFeedbackVm } from "~/admin/presentation/IdentifierCheck/IdentifierFeedback.js";

export interface DetachCopyOpenInput {
    menuId: string;
    title: string;
    languageLabel: string;
    onClosed?(detached: boolean): void;
}

export type CopyDetachedListener = (title: string, languageLabel: string) => void;

export interface DetachCopyVm {
    open: boolean;
    title: string;
    body: string;
    identifier: string;
    identifierFeedback: IdentifierFeedbackVm;
    detaching: boolean;
    alert: string | null;
    canSubmit: boolean;
}

export interface IDetachCopyPresenter {
    vm: DetachCopyVm;
    open(input: DetachCopyOpenInput): void;
    close(): void;
    setIdentifier(value: string): void;
    submit(): Promise<boolean>;
    dispose(): void;
}

export const DetachCopyPresenter = createAbstraction<IDetachCopyPresenter>(
    "NavigationMenus/DetachCopyPresenter"
);

export namespace DetachCopyPresenter {
    export type Interface = IDetachCopyPresenter;
    export type Vm = DetachCopyVm;
    export type OpenInput = DetachCopyOpenInput;
    export type DetachedListener = CopyDetachedListener;
}
