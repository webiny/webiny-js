export interface NodeFormFocusRequest {
    target: string;
    token: number;
}

export interface INodeFormFocusPresenter {
    readonly focusRequest: NodeFormFocusRequest | null;
    readonly focusTried: boolean;
    request(target: string, token: number): void;
    focusAttempted(): void;
    focusHandled(): void;
    focusInterrupted(): void;
    nodeShown(nodeId: string | null): void;
    reset(): void;
}

export namespace NodeFormFocusPresenter {
    export type Interface = INodeFormFocusPresenter;
    export type Request = NodeFormFocusRequest;
}
