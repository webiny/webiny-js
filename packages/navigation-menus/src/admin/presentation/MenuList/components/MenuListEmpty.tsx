import React from "react";
import { EmptyState } from "@webiny/admin-ui";

/** Placeholder until the designer's description from the `States` board is available (design-ask). */
const EMPTY_DESCRIPTION = "Create a menu, then load it on your website by its identifier.";

export interface MenuListEmptyProps {
    newMenu: React.ReactNode;
}

/** No menus yet: the same "New menu" as the header; no "Read the docs" (Decision 13). */
export const MenuListEmpty = ({ newMenu }: MenuListEmptyProps) => {
    return <EmptyState title={"No menus yet"} description={EMPTY_DESCRIPTION} actions={newMenu} />;
};
