import { Result } from "@webiny/feature/api";
import type { GenericRecord } from "@webiny/api/types.js";
import { WebsocketsSendToConnectionsUseCase } from "@webiny/api-websockets/exports/api.js";
import type { WebsocketsError } from "@webiny/api-websockets/features/shared/errors.js";
import { RecordingWebsocketsSend } from "./RecordingWebsocketsSend.js";
import { type SentFrame } from "./RecordingWebsocketsSend.js";
import { WORKFLOWS_REVIEW_CHANGED_WEBSOCKET_ACTION } from "~/shared/notifications/constants.js";

export class SplitWebsocketsSend extends RecordingWebsocketsSend {
    public readonly changes: SentFrame[] = [];

    public override async execute<T extends GenericRecord = GenericRecord>(
        connections: WebsocketsSendToConnectionsUseCase.Connection[],
        data: WebsocketsSendToConnectionsUseCase.Data<T>
    ): Promise<Result<void, WebsocketsError>> {
        if (data.action !== WORKFLOWS_REVIEW_CHANGED_WEBSOCKET_ACTION) {
            return super.execute(connections, data);
        }

        const message: WebsocketsSendToConnectionsUseCase.Data<GenericRecord> =
            structuredClone(data);
        this.changes.push({ connections: structuredClone(connections), message });
        return Result.ok();
    }
}
