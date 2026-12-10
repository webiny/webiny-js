import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { CopyButton } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { IConnectedAppsPresenter } from "./abstractions.js";

export interface ConnectionEndpointsProps {
    presenter: IConnectedAppsPresenter;
}

/** The addresses apps connect to, such as the MCP server's, each with a button to copy it. */
export const ConnectionEndpoints = createReactiveComponent(function ConnectionEndpoints({
    presenter
}: ConnectionEndpointsProps) {
    const { endpoints } = presenter.vm;
    if (endpoints.length === 0) {
        return null;
    }

    return (
        <div className={"flex flex-col gap-sm"} data-testid={"oauth-connection-endpoints"}>
            {endpoints.map(endpoint => (
                <div key={endpoint.url} className={"flex items-center gap-sm"}>
                    <Text as={"div"}>
                        <strong>{endpoint.name}</strong>: <code>{endpoint.url}</code>
                    </Text>
                    <CopyButton
                        value={endpoint.url}
                        variant={"ghost"}
                        size={"sm"}
                        aria-label={`Copy the ${endpoint.name} URL`}
                    />
                </div>
            ))}
            <Text as={"div"} size={"sm"} className={"text-neutral-strong"}>
                Add this URL as a connector in your AI app (Claude, ChatGPT and others), then allow
                it when Webiny asks.
            </Text>
        </div>
    );
});
