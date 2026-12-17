import { Result } from "@webiny/feature/api";
import type { GenericRecord } from "@webiny/api/types.js";
import { WebsocketsSendToConnectionsUseCase } from "@webiny/api-websockets/exports/api.js";
import type { WebsocketsError } from "@webiny/api-websockets/features/shared/errors.js";
import { FakeWebsocketFailure } from "./FakeWebsocketFailure.js";
import type { WebsocketFakeMode } from "./FakeWebsocketConnections.js";

export interface SentFrame {
    connections: WebsocketsSendToConnectionsUseCase.Connection[];
    message: WebsocketsSendToConnectionsUseCase.Data<GenericRecord>;
}

export class RecordingWebsocketsSend implements WebsocketsSendToConnectionsUseCase.Interface {
    public readonly sent: SentFrame[] = [];
    public mode: WebsocketFakeMode = "ok";
    public onlyFor: string | null = null;
    public failureMessage = "The websocket send failed.";
    public holdMs = 0;
    public inFlight = 0;
    public maxInFlight = 0;

    public async execute<T extends GenericRecord = GenericRecord>(
        connections: WebsocketsSendToConnectionsUseCase.Connection[],
        data: WebsocketsSendToConnectionsUseCase.Data<T>
    ): Promise<Result<void, WebsocketsError>> {
        this.sent.push({
            connections: structuredClone(connections),
            message: structuredClone(data) as WebsocketsSendToConnectionsUseCase.Data<GenericRecord>
        });
        this.inFlight += 1;
        this.maxInFlight = Math.max(this.maxInFlight, this.inFlight);
        try {
            if (this.holdMs > 0) {
                await new Promise<void>(resolve => setTimeout(resolve, this.holdMs));
            }
            const applies = this.onlyFor === null || this.onlyFor === connections[0]?.connectionId;
            if (applies && this.mode === "throw") {
                throw new Error(this.failureMessage);
            }
            if (applies && this.mode === "fail") {
                return Result.fail(new FakeWebsocketFailure(this.failureMessage) as never);
            }
            return Result.ok();
        } finally {
            this.inFlight -= 1;
        }
    }
}
