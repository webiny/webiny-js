import { useEffect } from "react";
import type { GenericComponent } from "~/index.js";
import type { Decorator } from "~/index.js";
import { useApp } from "~/index.js";

export interface ProviderProps {
    hoc: Decorator<GenericComponent>;
}

/**
 * Register a new React context provider.
 */
export const Provider = ({ hoc }: ProviderProps) => {
    const { addProvider } = useApp();

    useEffect(() => {
        return addProvider(hoc);
    }, []);

    return null;
};
