import React from "react";
import { MenuEditorScope } from "./MenuEditorScope.js";
import type { MenuEditorViewProps } from "./MenuEditorViewProps.js";

// A new scope per route, so a load of the previous route can't show its menu here.
export const MenuEditorView = (props: MenuEditorViewProps) => (
    <MenuEditorScope key={`${props.menuId}:${props.revision ?? "latest"}`} {...props} />
);
