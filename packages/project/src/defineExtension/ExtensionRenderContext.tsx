import React, { createContext, useContext } from "react";
import { type ExtensionInstanceModelContext } from "./models/ExtensionInstanceModel.js";

const ExtensionRenderContext = createContext<ExtensionInstanceModelContext | undefined>(undefined);

interface ExtensionRenderContextProviderProps {
    value: ExtensionInstanceModelContext;
    children: React.ReactNode;
}

/**
 * Gives the extensions rendered below it what a schema function is built with (`{ project }`), so
 * each extension can parse its props while the config renders.
 */
export const ExtensionRenderContextProvider = ({
    value,
    children
}: ExtensionRenderContextProviderProps) => {
    return (
        <ExtensionRenderContext.Provider value={value}>{children}</ExtensionRenderContext.Provider>
    );
};

export function useExtensionRenderContext(): ExtensionInstanceModelContext | undefined {
    return useContext(ExtensionRenderContext);
}
