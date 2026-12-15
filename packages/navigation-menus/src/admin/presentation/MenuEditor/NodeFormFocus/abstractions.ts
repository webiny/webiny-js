/** A rejected write's request: the node form focuses the first field in error of `target`. */
export interface NodeFormFocusRequest {
    /** The node the request was made on, selected when it was made. */
    target: string;
    /** New on every request, so a request on the same node focuses again. */
    token: number;
}

export interface INodeFormFocusPresenter {
    /**
     * Open until the node form took the focus, or a click, a focus change, another node or a
     * read-only editor ended it. A form still loading takes it once its control is there.
     */
    readonly focusRequest: NodeFormFocusRequest | null;
    /** The node form tried the open request; DOM changes try it again only then. */
    readonly focusTried: boolean;
    /** A rejected write selected `target`, its first flagged node. */
    request(target: string, token: number): void;
    /** The node form tried the open request, after the render that showed it. */
    focusAttempted(): void;
    /** The node form took the focus, or the request ended without it. */
    focusHandled(): void;
    /** A click or a focus change: ends a request the node form has tried; an untried one stays. */
    focusInterrupted(): void;
    /** The node form shows this node: a request made on another node ends. */
    nodeShown(nodeId: string | null): void;
    /** Drops the request: the editor loads or goes away. */
    reset(): void;
}

export namespace NodeFormFocusPresenter {
    export type Interface = INodeFormFocusPresenter;
    export type Request = NodeFormFocusRequest;
}
