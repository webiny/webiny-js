import type { IGenericData } from "~/domain/types.js";
import type { IWebsocketsAction } from "~/domain/types.js";
import type { IWebsocketsManagerCloseEvent } from "~/domain/types.js";
import type { IWebsocketsManagerErrorEvent } from "~/domain/types.js";
import type { IWebsocketsManagerMessageEvent } from "~/domain/types.js";
import type { IWebsocketsSubscription } from "~/domain/types.js";

export * from "./domain/types.js";

export interface IWebsocketsContextSendCallable {
    <T extends IGenericData = IGenericData>(action: string, data?: T, timeout?: number): void;
}

export interface IWebsocketsContextCreateActionCallable<
    T extends IGenericData = IGenericData,
    R extends IGenericData = IGenericData
> {
    (name: string): IWebsocketsAction<T, R>;
}

export interface ISocketsContextOnMessageCallable {
    <T extends IncomingGenericData = IncomingGenericData>(
        action: string,
        cb: (data: T) => void
    ): IWebsocketsSubscription<IWebsocketsManagerMessageEvent<T>>;
}

export interface ISocketsContextOnErrorCallable {
    (
        cb: (data: IWebsocketsManagerErrorEvent) => void
    ): IWebsocketsSubscription<IWebsocketsManagerErrorEvent>;
}

export interface ISocketsContextOnCloseCallable {
    (
        cb: (data: IWebsocketsManagerCloseEvent) => void
    ): IWebsocketsSubscription<IWebsocketsManagerCloseEvent>;
}

export interface IWebsocketsContext {
    send: IWebsocketsContextSendCallable;
    createAction: IWebsocketsContextCreateActionCallable;
    onMessage: ISocketsContextOnMessageCallable;
    onError: ISocketsContextOnErrorCallable;
    onClose: ISocketsContextOnCloseCallable;
}

export interface IncomingGenericData extends IGenericData {
    action: string;
}
