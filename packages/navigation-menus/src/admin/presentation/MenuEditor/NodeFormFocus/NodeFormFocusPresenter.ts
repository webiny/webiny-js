import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import type { MenuEditorPresenter } from "../abstractions.js";
import type { NodeFormFocusPresenter as Abstraction } from "./abstractions.js";
import type { NodeFormFocusRequest } from "./abstractions.js";

/** The node form's focus request after a rejected write, built by the editor. */
export class NodeFormFocusPresenter implements Abstraction.Interface {
    private pending: NodeFormFocusRequest | null = null;
    /** The node form tried `pending`: from then on a click or a focus change ends it. */
    private tried = false;

    constructor(private readonly editor: MenuEditorPresenter.Interface) {
        makeAutoObservable<NodeFormFocusPresenter, "editor" | "pending">(this, {
            editor: false,
            pending: observableRef
        });
    }

    get focusRequest(): NodeFormFocusRequest | null {
        return this.pending;
    }

    get focusTried(): boolean {
        return this.tried;
    }

    request(target: string, token: number): void {
        this.pending = { target, token };
        this.tried = false;
    }

    focusTaken(): void {
        this.tried = this.pending !== null;
    }

    focusInterrupted(): void {
        if (!this.tried) {
            return;
        }
        this.focusHandled();
    }

    focusHandled(): void {
        if (this.pending === null) {
            return;
        }
        this.pending = null;
        this.tried = false;
        this.editor.acknowledgeOpenedIssues();
    }

    nodeShown(nodeId: string | null): void {
        if (this.pending === null || this.pending.target === nodeId) {
            return;
        }
        this.focusHandled();
    }

    reset(): void {
        this.pending = null;
        this.tried = false;
    }
}
