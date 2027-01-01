import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { GenericRecord } from "@webiny/api/types.js";
import type { IWebsocketsTransportSendData } from "../types.js";
import type { WebsocketServiceError } from "../WebsocketServiceError.js";

export interface ISendToTenantUseCase {
    execute<T extends GenericRecord = GenericRecord>(
        data: IWebsocketsTransportSendData<T>
    ): Promise<Result<void, WebsocketServiceError>>;
}

/**
 * Sends a message to every open websocket connection of the current tenant, whoever it belongs to.
 * A connection says nothing about its user's permissions, so a message must not hold anything that
 * only some of them may see. For another tenant, resolve it from that tenant's scope.
 *
 * Declared here so that any package can send without depending on a websockets package;
 * `@webiny/api-websockets` implements it. Without that package the send does nothing, see
 * `NullSendToTenantUseCase`.
 */
export const WebsocketsSendToTenantUseCase =
    createAbstraction<ISendToTenantUseCase>("Websockets/SendToTenant");

export namespace WebsocketsSendToTenantUseCase {
    export type Interface = ISendToTenantUseCase;
    export type Data<T extends GenericRecord> = IWebsocketsTransportSendData<T>;
    export type Error = WebsocketServiceError;
    export type Return = Promise<Result<void, WebsocketServiceError>>;
}
