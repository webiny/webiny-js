import React from "react";
import { Button, EmptyState } from "@webiny/admin-ui";

export interface MenuListNoMatchProps {
    onClearFilters: () => void;
}

/** A search or filter matched no menu: "Clear filters" clears both. */
export const MenuListNoMatch = ({ onClearFilters }: MenuListNoMatchProps) => {
    return (
        <EmptyState
            title={"No menus match your search or filters."}
            actions={
                <Button variant={"secondary"} text={"Clear filters"} onClick={onClearFilters} />
            }
        />
    );
};
