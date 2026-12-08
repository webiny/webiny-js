import React from "react";
import { DropdownMenuItem } from "./DropdownMenuItem.js";
import { type DropdownMenuItemLinkProps } from "./DropdownMenuItem.js";
import { makeDecoratable } from "~/utils.js";
import { withStaticProps } from "~/utils.js";
import { DropdownMenuItemIcon } from "./DropdownMenuItemIcon.js";
import { type DropdownMenuItemIconProps } from "./DropdownMenuItemIcon.js";

export type DropdownMenuLinkProps = DropdownMenuItemLinkProps;

const DropdownMenuLinkBase = (props: DropdownMenuLinkProps) => {
    return <DropdownMenuItem {...props} />;
};

const DecoratableDropdownMenuLink = makeDecoratable("DropdownMenuLink", DropdownMenuLinkBase);

const DropdownMenuLink = withStaticProps(DecoratableDropdownMenuLink, {
    Icon: DropdownMenuItemIcon
});

export { DropdownMenuLink, type DropdownMenuItemLinkProps, type DropdownMenuItemIconProps };
