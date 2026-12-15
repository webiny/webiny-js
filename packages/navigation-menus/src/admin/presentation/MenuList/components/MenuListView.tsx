import React from "react";
import { useMemo } from "react";
import { DiContainerProvider } from "@webiny/app";
import { useContainer } from "@webiny/app";
import { MenuListPresenterFeature } from "../feature.js";
import { NewMenuPresenterFeature } from "../../NewMenu/feature.js";
import { MenuListViewInner } from "./MenuListViewInner.js";

/** The menu list: a fresh presenter per visit, in its own child container. */
export const MenuListView = () => {
    const container = useContainer();

    const scopedContainer = useMemo(() => {
        const child = container.createChildContainer();
        MenuListPresenterFeature.register(child);
        NewMenuPresenterFeature.register(child);
        return child;
    }, [container]);

    return (
        <DiContainerProvider container={scopedContainer}>
            <MenuListViewInner />
        </DiContainerProvider>
    );
};
