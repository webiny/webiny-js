import React, { createContext, useContext } from "react";

export interface LocalDevProviderProps {
    localDev?: boolean;
    children: React.ReactNode;
}

const LocalDevContext = createContext<boolean>(false);

// Whether the config renders for a `webiny watch` run. Comes from the project SDK params.
export const LocalDevProvider = ({ localDev, children }: LocalDevProviderProps) => {
    return (
        <LocalDevContext.Provider value={localDev === true}>{children}</LocalDevContext.Provider>
    );
};

export const useIsLocalDev = () => {
    return useContext(LocalDevContext);
};
