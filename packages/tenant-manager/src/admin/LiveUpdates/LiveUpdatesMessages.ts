import { WebsocketEventHandler } from "@webiny/app/features/websocketEvents/index.js";
import { LiveUpdates } from "./abstractions.js";

class LiveUpdatesMessagesImpl implements WebsocketEventHandler.Interface {
    constructor(private liveUpdates: LiveUpdates.Interface) {}

    async handle(event: WebsocketEventHandler.Event): Promise<void> {
        this.liveUpdates.receive(event.payload.action);
    }
}

export const LiveUpdatesMessages = WebsocketEventHandler.createImplementation({
    implementation: LiveUpdatesMessagesImpl,
    dependencies: [LiveUpdates]
});
