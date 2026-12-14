import { createAbstraction } from "@webiny/feature/admin";

/**
 * `connecting`: the preview was just loaded, and the frontend hasn't sent its handshake yet.
 * `connected`: the frontend sent its handshake, so the editor can talk to it.
 * `unreachable`: nothing is listening on the preview origin, usually because no frontend is running.
 * `unresponsive`: something is listening, but it never sent the handshake. It isn't a Webiny
 * frontend, or the SDK isn't set up in it.
 */
export type PreviewConnectionStatus = "connecting" | "connected" | "unreachable" | "unresponsive";

export interface IPreviewConnectionVm {
    status: PreviewConnectionStatus;
    // The origin the preview loads from, e.g. `http://localhost:3000`.
    origin: string;
    /**
     * Set when the frontend was connected and then went away, so the copy can say the connection was
     * lost rather than that there never was one. Cleared once it connects again.
     */
    lost: boolean;
    // What to tell the user while there's no frontend to talk to. `null` while connecting or connected.
    message: IPreviewConnectionMessageVm | null;
}

/**
 * The description names the origin, so it comes in parts around it, for the view to set the origin
 * apart. `afterOrigin` starts with its own punctuation.
 */
export interface IPreviewConnectionMessageVm {
    title: string;
    beforeOrigin: string;
    origin: string;
    afterOrigin: string;
    // Where to read how to set up a frontend.
    docsUrl: string;
}

export interface IPreviewConnectionHost {
    // Loads the preview again. The host then calls `load()` with the URL it loads.
    reload(): void;
}

export interface IPreviewConnectionPresenter {
    vm: IPreviewConnectionVm;
    // Called once, by whatever shows the preview, before the first `load()`.
    init(host: IPreviewConnectionHost): void;
    // Called every time the preview iframe loads a URL. Starts detection over.
    load(url: string): void;
    // Called when the frontend sends its handshake. Decides the status, whatever the probe said.
    markConnected(): void;
    retry(): void;
    dispose(): void;
}

export const PreviewConnectionPresenter = createAbstraction<IPreviewConnectionPresenter>(
    "FrontendSettings/PreviewConnectionPresenter"
);

export namespace PreviewConnectionPresenter {
    export type Interface = IPreviewConnectionPresenter;
    export type ViewModel = IPreviewConnectionVm;
    export type Message = IPreviewConnectionMessageVm;
    export type Status = PreviewConnectionStatus;
    export type Host = IPreviewConnectionHost;
}

export interface IOriginProbe {
    /**
     * Whether anything answers on the origin. `false` means the connection was refused or failed,
     * which is fast. `true` says nothing about whether it's a Webiny frontend.
     */
    isReachable(origin: string): Promise<boolean>;
}

export const OriginProbe = createAbstraction<IOriginProbe>("FrontendSettings/OriginProbe");

export namespace OriginProbe {
    export type Interface = IOriginProbe;
}

export interface IScheduledTask {
    cancel(): void;
}

export interface IScheduler {
    schedule(delayMs: number, callback: () => void): IScheduledTask;
}

export const Scheduler = createAbstraction<IScheduler>("FrontendSettings/Scheduler");

export namespace Scheduler {
    export type Interface = IScheduler;
    export type Task = IScheduledTask;
}

export interface IPageVisibility {
    isVisible(): boolean;
    // Calls the listener whenever the page is shown or hidden. Returns the unsubscribe function.
    onChange(listener: (visible: boolean) => void): () => void;
}

export const PageVisibility = createAbstraction<IPageVisibility>("FrontendSettings/PageVisibility");

export namespace PageVisibility {
    export type Interface = IPageVisibility;
}
