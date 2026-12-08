import React from "react";
import type { GenericComponent } from "@webiny/react-composition";
import type { Decorator } from "@webiny/react-composition";
import { Provider } from "./Provider.js";

/**
 * Creates a component, which, when mounted, will register an app provider.
 * This is particularly useful for wrapping the entire app with custom React Context providers.
 * For more information, visit https://www.webiny.com/docs/admin-area/basics/framework.
 */
export function createProviderPlugin(decorator: Decorator<GenericComponent>) {
    return function ProviderPlugin() {
        return <Provider hoc={decorator} />;
    };
}
