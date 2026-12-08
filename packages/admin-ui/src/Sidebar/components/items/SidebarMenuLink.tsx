import React from "react";
import { SidebarMenuItem } from "./SidebarMenuItem.js";
import { type SidebarMenuItemLinkProps } from "./SidebarMenuItem.js";
import { makeDecoratable } from "~/utils.js";
import { withStaticProps } from "~/utils.js";
import { SidebarMenuItemIcon } from "~/Sidebar/components/items/SidebarMenuItemIcon.js";
import { type SidebarMenuItemIconProps } from "~/Sidebar/components/items/SidebarMenuItemIcon.js";
import { SidebarMenuItemAction } from "~/Sidebar/components/items/SidebarMenuItemAction.js";
import { type SidebarMenuItemActionProps } from "~/Sidebar/components/items/SidebarMenuItemAction.js";
import { SidebarMenuItemBadge } from "~/Sidebar/components/items/SidebarMenuItemBadge.js";
import { type SidebarMenuItemBadgeProps } from "~/Sidebar/components/items/SidebarMenuItemBadge.js";

const SidebarMenuLinkBase = (props: SidebarMenuItemLinkProps) => {
    return <SidebarMenuItem {...props} />;
};

const DecoratableSidebarMenuLink = makeDecoratable("SidebarMenuLink", SidebarMenuLinkBase);

const SidebarMenuLink = withStaticProps(DecoratableSidebarMenuLink, {
    Icon: SidebarMenuItemIcon,
    Action: SidebarMenuItemAction,
    Badge: SidebarMenuItemBadge
});

export {
    SidebarMenuLink,
    type SidebarMenuItemLinkProps,
    type SidebarMenuItemIconProps,
    type SidebarMenuItemActionProps,
    type SidebarMenuItemBadgeProps
};
