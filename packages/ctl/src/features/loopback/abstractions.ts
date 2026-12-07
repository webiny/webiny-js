import { createAbstraction } from "@webiny/feature/api";
import type { AuthorizationResponse } from "~/domain/AuthorizationResponse.js";

/** A listener waiting on `127.0.0.1` for the browser to come back from Admin. */
export interface ILoopbackSession {
    // `http://127.0.0.1:<port>/callback`.
    redirectUri: string;
    // `null` when nothing came back in time.
    waitForResponse(timeoutMs: number): Promise<AuthorizationResponse | null>;
    close(): Promise<void>;
}

/** Starts the loopback redirect listener of RFC 8252 §7.3, on a port the OS picks. */
export interface ILoopbackListener {
    start(): Promise<ILoopbackSession>;
}

export const LoopbackListener = createAbstraction<ILoopbackListener>("Ctl/LoopbackListener");

export namespace LoopbackListener {
    export type Interface = ILoopbackListener;
    export type Session = ILoopbackSession;
}
