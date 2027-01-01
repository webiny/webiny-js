import { BaseEvent } from "~/features/eventPublisher/index.js";
import { WebsocketConnectionEventHandler } from "./abstractions.js";

export interface WebsocketConnectionData {
    isConnected: boolean;
}

/**
 * Published when the websocket connects and when it disconnects. Messages sent while it was
 * disconnected are lost, so whoever relies on them has to read the current state after a reconnect.
 */
export class WebsocketConnectionEvent extends BaseEvent<WebsocketConnectionData> {
    readonly eventType = "Websockets/ConnectionChanged" as const;

    getHandlerAbstraction() {
        return WebsocketConnectionEventHandler;
    }
}
