import React from "react";
import { SidebarMenuItem } from "./SidebarMenuItem.js";
import { type SidebarMenuItemGroupProps } from "./SidebarMenuItem.js";
import { makeDecoratable } from "~/utils.js";
import { withStaticProps } from "~/utils.js";
import { SidebarMenuItemIcon } from "~/Sidebar/components/items/SidebarMenuItemIcon.js";
import { type SidebarMenuItemIconProps } from "~/Sidebar/components/items/SidebarMenuItemIcon.js";
import { SidebarMenuItemAction } from "~/Sidebar/components/items/SidebarMenuItemAction.js";
import { type SidebarMenuItemActionProps } from "~/Sidebar/components/items/SidebarMenuItemAction.js";

const SidebarMenuGroupBase = (props: SidebarMenuItemGroupProps) => {
    return <SidebarMenuItem variant={"group-label"} {...props} />;
};

const DecoratableSidebarMenuGroup = makeDecoratable("SidebarMenuGroup", SidebarMenuGroupBase);

const SidebarMenuGroup = withStaticProps(DecoratableSidebarMenuGroup, {
    Icon: SidebarMenuItemIcon,
    Action: SidebarMenuItemAction
});

export {
    SidebarMenuGroup,
    type SidebarMenuItemGroupProps,
    type SidebarMenuItemIconProps,
    type SidebarMenuItemActionProps
};
