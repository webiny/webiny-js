import { createAbstraction } from "@webiny/feature/admin";

export interface ILiveUpdatesSubscriber {
    /* The API sent a message with this action. */
    onMessage(action: string): void;
    /* Messages arrive from now on. What was sent until now may be missed. */
    onConnected(): void;
}

/** Whether the websocket works, and what the API says over it. Without one it's never connected. */
export interface ILiveUpdates {
    isConnected(): boolean;
    /** Until the returned function is called. */
    subscribe(subscriber: ILiveUpdatesSubscriber): () => void;
    setConnected(isConnected: boolean): void;
    receive(action: string): void;
}

export const LiveUpdates = createAbstraction<ILiveUpdates>("TenantManager/LiveUpdates");

export namespace LiveUpdates {
    export type Interface = ILiveUpdates;
    export type Subscriber = ILiveUpdatesSubscriber;
}
