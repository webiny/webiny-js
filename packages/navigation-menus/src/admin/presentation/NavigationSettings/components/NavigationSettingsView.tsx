import React from "react";
import { useMemo } from "react";
import { DiContainerProvider } from "@webiny/app";
import { useContainer } from "@webiny/app";
import { NavigationMenusWithConfig } from "~/admin/config/NavigationMenusConfig.js";
import { NavigationSettingsPresenterFeature } from "~/admin/presentation/NavigationSettings/feature.js";
import { NavigationSettingsContent } from "./NavigationSettingsContent.js";

export interface NavigationSettingsViewProps {
    scope: string | null;
}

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
