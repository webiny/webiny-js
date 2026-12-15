import { createAbstraction } from "@webiny/feature/api";
import type { NonEmptyArray } from "@webiny/api/types.js";
import type { NotificationDetails } from "~/api/domain/notifications/types.js";

export interface INotificationTransportUser {
    id: string;
    email: string;
    displayName: string;
}

export type INotificationTransportMessageDetails = NotificationDetails;

export interface INotificationTransportMessage {
    title: string;
    body: string;
    url: string | null;
    linkLabel: string;
    footer?: string;
    details?: INotificationTransportMessageDetails;
}

export interface INotificationTransportSendParams {
    users: NonEmptyArray<INotificationTransportUser>;
    message: INotificationTransportMessage;
}

export interface INotificationTransport {
    readonly id: string;
    readonly title: string;
    readonly description?: string;
    send(params: INotificationTransportSendParams): Promise<void>;
}

export const NotificationTransport = createAbstraction<INotificationTransport>(
    "WorkflowNotificationTransport"
);

export namespace NotificationTransport {
    export type Interface = INotificationTransport;
    export type SendParams = INotificationTransportSendParams;
    export type User = INotificationTransportUser;
    export type Message = INotificationTransportMessage;
    export type MessageDetails = INotificationTransportMessageDetails;
}
