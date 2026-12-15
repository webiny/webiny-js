import React from "react";
import { useMemo } from "react";
import { DiContainerProvider } from "@webiny/app";
import { useContainer } from "@webiny/app";
import { NavigationMenusWithConfig } from "~/admin/config/NavigationMenusConfig.js";
import { NavigationSettingsPresenterFeature } from "~/admin/presentation/NavigationSettings/feature.js";
import { NavigationSettingsContent } from "./NavigationSettingsContent.js";

export interface NavigationSettingsViewProps {
    /** The scope to select after the load, from the route; site-wide when null or unknown. */
    scope: string | null;
}

/** The navigation settings screen: a transient presenter in a child container per visit. */
export const NavigationSettingsView = ({ scope }: NavigationSettingsViewProps) => {
    const container = useContainer();

    const scopedContainer = useMemo(() => {
        const child = container.createChildContainer();
        NavigationSettingsPresenterFeature.register(child);
        return child;
    }, [container]);

    return (
        <NavigationMenusWithConfig>
            <DiContainerProvider container={scopedContainer}>
                <NavigationSettingsContent scope={scope} />
            </DiContainerProvider>
        </NavigationMenusWithConfig>
    );
};
