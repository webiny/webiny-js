import { WebsocketConnectionEventHandler } from "@webiny/app/features/websocketEvents/index.js";
import { LiveUpdates } from "./abstractions.js";

class LiveUpdatesConnectionImpl implements WebsocketConnectionEventHandler.Interface {
    constructor(private liveUpdates: LiveUpdates.Interface) {}

    async handle(event: WebsocketConnectionEventHandler.Event): Promise<void> {
        this.liveUpdates.setConnected(event.payload.isConnected);
    }
}

export const LiveUpdatesConnection = WebsocketConnectionEventHandler.createImplementation({
    implementation: LiveUpdatesConnectionImpl,
    dependencies: [LiveUpdates]
});
