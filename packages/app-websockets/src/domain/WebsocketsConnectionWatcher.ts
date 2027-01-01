import type { IWebsocketsSubscription } from "./abstractions/IWebsocketsSubscriptionManager.js";
import type { IWebsocketsSubscriptionManager } from "./types.js";

export interface IWebsocketsConnectionWatcherParams {
    subscriptionManager: IWebsocketsSubscriptionManager;
    /* Of the socket in use. */
    isConnected(): boolean;
    onChange(isConnected: boolean): Promise<void> | void;
}

/**
 * Calls `onChange` whenever the connection opens or closes, until it's stopped.
 * It goes by the socket in use, because the events can be about another one: after a change of the
 * tenant, the old socket may close only when the new one is open already.
 */
export class WebsocketsConnectionWatcher {
    private readonly params: IWebsocketsConnectionWatcherParams;
    private readonly subscriptions: IWebsocketsSubscription<any>[];
    private wasConnected: boolean;

    private constructor(params: IWebsocketsConnectionWatcherParams) {
        this.params = params;
        this.wasConnected = params.isConnected();
        const check = () => this.check();
        this.subscriptions = [
            params.subscriptionManager.onOpen(check),
            params.subscriptionManager.onClose(check)
        ];
    }

    public static start(params: IWebsocketsConnectionWatcherParams): WebsocketsConnectionWatcher {
        return new WebsocketsConnectionWatcher(params);
    }

    public stop(): void {
        this.subscriptions.forEach(subscription => subscription.off());
    }

    private async check(): Promise<void> {
        const isConnected = this.params.isConnected();
        if (isConnected === this.wasConnected) {
            return;
        }
        this.wasConnected = isConnected;
        await this.params.onChange(isConnected);
    }
}
