import React from "react";
import { useMemo } from "react";
import { DiContainerProvider } from "@webiny/app";
import { useContainer } from "@webiny/app";
import { NavigationMenusWithConfig } from "~/admin/config/NavigationMenusConfig.js";
import { MenuEditorPresenterFeature } from "~/admin/presentation/MenuEditor/feature.js";
import { MenuEditorContent } from "./MenuEditorContent.js";
import type { MenuEditorViewProps } from "./MenuEditorViewProps.js";

/** One route's editor: a transient presenter in its own child container. */
export const MenuEditorScope = (props: MenuEditorViewProps) => {
    const container = useContainer();

    const scopedContainer = useMemo(() => {
        const child = container.createChildContainer();
        MenuEditorPresenterFeature.register(child);
        return child;
    }, [container]);

    return (
        <NavigationMenusWithConfig>
            <DiContainerProvider container={scopedContainer}>
                <MenuEditorContent {...props} />
            </DiContainerProvider>
        </NavigationMenusWithConfig>
    );
};
