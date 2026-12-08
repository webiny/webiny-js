import React from "react";
import { Provider } from "./Provider.js";
import { Plugins } from "./Plugins.js";
import type { GenericComponent } from "@webiny/react-composition";
import type { Decorator } from "@webiny/react-composition";

interface PluginProps {
    providers?: Decorator<GenericComponent>[];
    children?: React.ReactNode;
}

export const Plugin = React.memo(function Plugin({ providers, children }: PluginProps) {
    return (
        <>
            {(providers || []).map((provider, index) => (
                <Provider key={index} hoc={provider} />
            ))}
            {children ? <Plugins>{children}</Plugins> : null}
        </>
    );
});
