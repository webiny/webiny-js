import React from "react";
import { MenuEditorScope } from "./MenuEditorScope.js";
import type { MenuEditorViewProps } from "./MenuEditorViewProps.js";

/**
 * The menu editor: one presenter per route. A language switch, a revision "Open"
 * or Back mounts a new scope, so a load of the route before can't show its menu here.
 */
export const MenuEditorView = (props: MenuEditorViewProps) => (
    <MenuEditorScope key={`${props.menuId}:${props.revision ?? "latest"}`} {...props} />
);
