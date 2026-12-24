import React from "react";
import { EmptyState } from "@webiny/admin-ui";

const EMPTY_DESCRIPTION =
    "Build header, footer and mobile menus from your website pages, CMS content and links, then publish them to your website.";

export interface MenuListEmptyProps {
    newMenu: React.ReactNode;
}

export const MenuListEmpty = ({ newMenu }: MenuListEmptyProps) => {
    return <EmptyState title={"No menus yet"} description={EMPTY_DESCRIPTION} actions={newMenu} />;
};
