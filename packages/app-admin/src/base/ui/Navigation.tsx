import React from "react";
import { createVoidComponent } from "@webiny/app";
import { makeDecoratable } from "@webiny/app";
import { Tags } from "~/base/ui/Tags.js";
import { useTags } from "~/base/ui/Tags.js";

export const useIsInNavigation = () => {
    const { location } = useTags();
    return location === "navigation";
};

export const Navigation = makeDecoratable("Navigation", () => {
    return (
        <Tags tags={{ location: "navigation" }}>
            <NavigationRenderer />
        </Tags>
    );
});

export const NavigationRenderer = makeDecoratable("NavigationRenderer", createVoidComponent());
