import type { EventBridgeEvent } from "@webiny/aws-sdk/types/index.js";
import { Abstraction } from "@webiny/di";
import type { InputHandler } from "@webiny/api-kernel-core";

export interface EventBridgeResult {
    success: boolean;
    message?: string;
}

export interface IEventBridgeInputHandler extends InputHandler.Interface<
    EventBridgeEvent<string, any>,
    EventBridgeResult
> {}

/**
 * Handles EventBridge events. Every handler sees every EventBridge event the Lambda gets, in a
 * chain: a handler returns `next()` for an event that isn't its own, so the handlers after it get
 * their turn. Returning anything else for another handler's event means that handler never runs.
 * An event no handler claims fails the invocation.
 */
export const EventBridgeInputHandler = new Abstraction<IEventBridgeInputHandler>(
    "EventBridgeInputHandler"
);

export namespace EventBridgeInputHandler {
    export type Interface<
        TDetailType extends string = string,
        TDetail = any
    > = InputHandler.Interface<EventBridgeEvent<TDetailType, TDetail>, EventBridgeResult>;
}

export type { EventBridgeEvent };
