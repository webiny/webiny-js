import { createAbstraction } from "@webiny/feature/admin";
import type { IdentifierFeedbackVm } from "~/admin/presentation/IdentifierCheck/IdentifierFeedback.js";
import type { IdentifierState } from "~/admin/presentation/IdentifierCheck/IdentifierState.js";

export interface DetachCopyOpenInput {
    menuId: string;
    title: string;
    languageLabel: string;
    /** Called once when the dialog closes; `detached` is true after a successful detach. */
    onClosed?(detached: boolean): void;
}

/** A host's toast after a detach; gets the copy's title and language label. */
export type CopyDetachedListener = (title: string, languageLabel: string) => void;

export interface DetachCopyVm {
    open: boolean;
    title: string;
    body: string;
    identifier: string;
    identifierState: IdentifierState;
    identifierFeedback: IdentifierFeedbackVm;
    detaching: boolean;
    error: string | null;
    /** The danger alert: the error, else the failed identifier check's message. */
    alert: string | null;
    canSubmit: boolean;
}

export interface IDetachCopyPresenter {
    vm: DetachCopyVm;
    open(input: DetachCopyOpenInput): void;
    close(): void;
    setIdentifier(value: string): void;
    /** True when the copy was detached. */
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
