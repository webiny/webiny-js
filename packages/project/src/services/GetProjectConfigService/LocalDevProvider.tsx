import React from "react";
import { LocalDevContext } from "./LocalDevContext.js";

export interface LocalDevProviderProps {
    localDev: boolean;
    children: React.ReactNode;
}

export const LocalDevProvider = ({ localDev, children }: LocalDevProviderProps) => {
    return <LocalDevContext.Provider value={localDev}>{children}</LocalDevContext.Provider>;
};
