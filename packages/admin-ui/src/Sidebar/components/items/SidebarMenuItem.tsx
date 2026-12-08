import React from "react";
import { makeDecoratable } from "~/utils.js";
import { withStaticProps } from "~/utils.js";
import { SidebarMenuItemIcon } from "./SidebarMenuItemIcon.js";
import { type SidebarMenuItemIconProps } from "./SidebarMenuItemIcon.js";
import { SidebarMenuItemAction } from "./SidebarMenuItemAction.js";
import { type SidebarMenuItemActionProps } from "./SidebarMenuItemAction.js";
import { SidebarMenuItemBadge } from "./SidebarMenuItemBadge.js";
import { type SidebarMenuItemBadgeProps } from "./SidebarMenuItemBadge.js";
import { SidebarMenuSubItem } from "./SidebarMenuSubItem.js";
import { useSidebarMenu } from "./SidebarMenuProvider.js";
import { SidebarMenuRootItem } from "~/Sidebar/components/items/SidebarMenuRootItem.js";
import { LinkProps } from "~/index.js";

export interface SidebarMenuItemBaseProps {
    text: React.ReactNode;
    className?: string;
    collapsible?: boolean;
    children?: React.ReactNode;
    onClick?: React.MouseEventHandler;
    icon?: React.ReactNode;
    action?: React.ReactNode;
    /**
     * `accent` draws the label and icon in the accent colour, for an item that stands out from the
     * navigation, such as an upgrade link.
     */
    variant?: "group-label" | "accent";
    active?: boolean;
    disabled?: boolean;
    pinnable?: boolean;
    pinnedIcon?: React.ReactNode;
    badge?: React.ReactNode;
}

type SidebarMenuItemButtonProps = SidebarMenuItemBaseProps & {
    to?: never;
    route?: never;
    params?: never;
};

type SidebarMenuItemGroupProps = SidebarMenuItemButtonProps;
type SidebarMenuItemLinkProps = SidebarMenuItemBaseProps & LinkProps;

type SidebarMenuItemProps = SidebarMenuItemButtonProps | SidebarMenuItemLinkProps;

const SidebarMenuItemBase = (props: SidebarMenuItemProps) => {
    const { currentLevel } = useSidebarMenu();

    if (currentLevel === 0) {
        return <SidebarMenuRootItem {...props} />;
    }

    return <SidebarMenuSubItem {...props} />;
};

const DecoratableSidebarMenuItem = makeDecoratable("SidebarMenuItem", SidebarMenuItemBase);

const SidebarMenuItem = withStaticProps(DecoratableSidebarMenuItem, {
    Icon: SidebarMenuItemIcon,
    Action: SidebarMenuItemAction,
    Badge: SidebarMenuItemBadge
});

export {
    SidebarMenuItem,
    type SidebarMenuItemProps,
    type SidebarMenuItemButtonProps,
    type SidebarMenuItemLinkProps,
    type SidebarMenuItemGroupProps,
    type SidebarMenuItemIconProps,
    type SidebarMenuItemActionProps,
    type SidebarMenuItemBadgeProps
};
