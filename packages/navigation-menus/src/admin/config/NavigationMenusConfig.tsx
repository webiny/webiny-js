import React from "react";
import { createConfigurableComponent } from "@webiny/react-properties";
import { NodeType } from "./NodeType.js";
import { SettingsField } from "./SettingsField.js";
import type { NavigationMenusConfigData } from "./types.js";
import type { NavigationMenusConfigProps } from "./types.js";

export const base = createConfigurableComponent<NavigationMenusConfigData>("NavigationMenus");

const ScopedNavigationMenusConfig = ({ children }: NavigationMenusConfigProps) => {
    return <base.Config>{children}</base.Config>;
};

ScopedNavigationMenusConfig.displayName = "NavigationMenusConfig";

export const NavigationMenusConfig = Object.assign(ScopedNavigationMenusConfig, {
    NodeType,
    SettingsField
});
export const NavigationMenusWithConfig = base.WithConfig;
