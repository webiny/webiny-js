import type { GenericRecord } from "@webiny/api/types.js";
import type { SecurityIdentity } from "~/types/security.js";

/**
 * Who a connection belongs to: the id only. Every tenant's connections are listed in root's storage,
 * so a name, or anything else about a person, would leave the storage their tenant runs on.
 */
export type IWebsocketsIdentity = Pick<SecurityIdentity, "id">;

export interface IWebsocketsTransportSendDataError {
    message: string;
    code: string;
    data?: GenericRecord;
    stack?: string;
}

export interface IWebsocketsTransportSendData<T extends GenericRecord> {
    messageId?: string;
    action?: string;
    data?: T;
    error?: IWebsocketsTransportSendDataError;
}
