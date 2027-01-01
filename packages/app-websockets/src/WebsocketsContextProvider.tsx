import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFeature, useTenantContext } from "@webiny/app-admin";
import { AuthenticationContextFeature } from "@webiny/app-admin/features/security/AuthenticationContext/feature.js";
import { EventPublisherFeature } from "@webiny/app/features/eventPublisher/feature.js";
import { EnvConfigFeature } from "@webiny/app/features/envConfig/feature.js";
import { WebsocketConnectionEvent } from "@webiny/app/features/websocketEvents/index.js";
import { WebsocketEvent } from "./events/WebsocketEvent.js";
import type {
    IncomingGenericData,
    IWebsocketsContext,
    IWebsocketsContextSendCallable,
    IWebsocketsManagerCloseEvent,
    IWebsocketsManagerErrorEvent
} from "~/types.js";
import { WebsocketsCloseCode } from "~/types.js";
import {
    createWebsocketsAction,
    createWebsocketsActions,
    createWebsocketsConnection,
    createWebsocketsManager,
    createWebsocketsSubscriptionManager,
    WebsocketsConnectionWatcher
} from "./domain/index.js";
import type { IGenericData, IWebsocketsManager } from "./domain/types.js";
import type { IWebsocketsSubscription } from "./domain/abstractions/IWebsocketsSubscriptionManager.js";

// No-op subscription returned when WS isn't connected (no URL configured).
const noopSubscription = (): IWebsocketsSubscription<any> => ({
    cb: () => undefined,
    id: "",
    off: () => undefined
});

export interface IWebsocketsContextProviderProps {
    loader?: React.ReactElement;
    children: React.ReactNode;
}

export const WebsocketsContext = React.createContext<IWebsocketsContext>(
    undefined as unknown as IWebsocketsContext
);

interface ICurrentData {
    tenant?: string;
}

export const WebsocketsContextProvider = (props: IWebsocketsContextProviderProps) => {
    const { tenant } = useTenantContext();
    const { authenticationContext } = useFeature(AuthenticationContextFeature);
    const { eventPublisher } = useFeature(EventPublisherFeature);

    // The WebSocket URL is resolved once, at the admin composition root, into EnvConfig (the only
    // place that reads process.env). Empty string = not configured → real-time updates are disabled.
    const envConfig = useFeature(EnvConfigFeature);
    const configuredWsUrl = envConfig.get("websocketUrl");
    const wsUrl = configuredWsUrl ? configuredWsUrl : undefined;

    const socketsRef = useRef<IWebsocketsManager | null>(null);

    const [current, setCurrent] = useState<ICurrentData>({});

    const getToken = useCallback(async () => {
        return await authenticationContext.getIdToken();
    }, [authenticationContext]);

    // Reconnecting after an unexpected close (with backoff) and the keepalive heartbeat live in
    // WebsocketsConnection, next to the socket they manage.
    const subscriptionManager = useMemo(() => createWebsocketsSubscriptionManager(), []);

    /**
     * We need this useEffect to close the websocket connection and remove window focus event in case component is unmounted.
     * This will, probably, happen only during the development phase.
     *
     * If we did not disconnect on component unmount, we would have a memory leak - multiple connections would be opened.
     */
    useEffect(() => {
        /**
         * We want to add a window event listener which will check if the connection is closed, and if its - it will connect again.
         */
        const abortController = new AbortController();

        window.addEventListener(
            "focus",
            () => {
                if (!socketsRef.current) {
                    return;
                } else if (socketsRef.current.isClosed()) {
                    console.log("Running auto-reconnect on focus.");
                    socketsRef.current.connect();
                }
            },
            { signal: abortController.signal }
        );
        window.addEventListener(
            "close",
            () => {
                subscriptionManager.triggerOnClose(
                    new CloseEvent("windowClose", {
                        code: WebsocketsCloseCode.GOING_AWAY,
                        reason: "Closing Window or Tab."
                    })
                );
            },
            { signal: abortController.signal }
        );

        return () => {
            abortController.abort();
        };
    }, []);

    /**
     * Tells feature code when the connection opens and closes. Must come before the effect that connects,
     * or it would miss the first connection.
     */
    useEffect(() => {
        const watcher = WebsocketsConnectionWatcher.start({
            subscriptionManager,
            isConnected: () => socketsRef.current?.isConnected() ?? false,
            onChange: isConnected => {
                return eventPublisher.publish(new WebsocketConnectionEvent({ isConnected }));
            }
        });
        return () => watcher.stop();
    }, [subscriptionManager, eventPublisher]);

    useEffect(() => {
        (async () => {
            const token = await getToken();
            if (!token || !tenant) {
                return;
            } else if (current.tenant === tenant) {
                return;
            } else if (socketsRef.current) {
                await socketsRef.current.close(WebsocketsCloseCode.NORMAL, "Changing tenant.");
            }
            const url = wsUrl;

            if (!url) {
                // No WS URL configured (e.g. the standalone hosting type) — skip WS, run app anyway.
                console.warn("WebSocket URL not configured; real-time updates are disabled.");
                return;
            }

            socketsRef.current = createWebsocketsManager(
                createWebsocketsConnection({
                    subscriptionManager,
                    url,
                    tenant,
                    getToken,
                    protocol: ["webiny-ws-v1"]
                })
            );
            await socketsRef.current.connect();

            setCurrent({ tenant });
        })();
    }, [tenant, subscriptionManager, getToken, wsUrl]);

    /**
     * Bridge: subscribe once to ALL incoming websocket messages and re-publish each one through
     * the EventPublisher as a `WebsocketEvent`. Feature code registers `WebsocketEventHandler`
     * handlers instead of subscribing to the websocket service directly.
     */
    useEffect(() => {
        if (!socketsRef.current) {
            return;
        }
        const subscription = socketsRef.current.onMessage<IncomingGenericData>(async event => {
            await eventPublisher.publish(new WebsocketEvent(event.data));
        });
        return () => {
            subscription.off();
        };
    }, [current.tenant, eventPublisher]);

    const websocketActions = useMemo(() => {
        return createWebsocketsActions({
            manager: socketsRef.current!,
            tenant,
            getToken
        });
    }, [socketsRef.current, tenant, getToken]);

    const send = useCallback<IWebsocketsContextSendCallable>(
        async (action, data, timeout) => {
            return websocketActions.run({
                action,
                data,
                timeout
            });
        },
        [websocketActions]
    );

    const createAction = useCallback(
        <T extends IGenericData = IGenericData, R extends IGenericData = IGenericData>(
            name: string
        ) => {
            return createWebsocketsAction<T, R>(websocketActions, name);
        },
        [websocketActions]
    );

    const onMessage = useCallback(
        <T extends IncomingGenericData = IncomingGenericData>(
            action: string,
            cb: (data: T) => void
        ) => {
            // No-op subscription when WS isn't connected (e.g. no URL configured).
            if (!socketsRef.current) {
                return noopSubscription();
            }
            return socketsRef.current.onMessage<T>(async event => {
                if (event.data.action !== action) {
                    return;
                }
                cb(event.data);
            });
        },
        [socketsRef.current]
    );

    const onError = useCallback(
        (cb: (data: IWebsocketsManagerErrorEvent) => void) => {
            if (!socketsRef.current) {
                return noopSubscription();
            }
            return socketsRef.current.onError(data => {
                return cb(data);
            });
        },
        [socketsRef.current]
    );

    const onClose = useCallback(
        (cb: (data: IWebsocketsManagerCloseEvent) => void) => {
            if (!socketsRef.current) {
                return noopSubscription();
            }
            return socketsRef.current.onClose(data => {
                return cb(data);
            });
        },
        [socketsRef.current]
    );

    // Only block the app on the WS connection when WS is actually configured. Without a URL
    // (e.g. the standalone hosting type), skip WS and render the app anyway.
    if (wsUrl && !socketsRef.current) {
        return props.loader || null;
    }

    const value: IWebsocketsContext = {
        send,
        createAction,
        onMessage,
        onError,
        onClose
    };
    return <WebsocketsContext.Provider value={value} {...props} />;
};
