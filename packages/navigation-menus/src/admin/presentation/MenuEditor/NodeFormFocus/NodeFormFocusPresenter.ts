import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import type { NodeFormFocusPresenter as Abstraction } from "./abstractions.js";
import type { NodeFormFocusRequest } from "./abstractions.js";

/** The node form's focus request after a rejected write, built by the editor. */
export class NodeFormFocusPresenter implements Abstraction.Interface {
    private pending: NodeFormFocusRequest | null = null;
    /** The node form tried `pending`: from then on a click or a focus change ends it. */
    private tried = false;

    constructor() {
        makeAutoObservable<NodeFormFocusPresenter, "pending">(this, {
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

    focusAttempted(): void {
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
