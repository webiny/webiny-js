import React from "react";
import { cn } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { buttonVariants } from "@webiny/admin-ui";
import { ReactComponent as Close } from "@webiny/icons/close.svg";
import type { FilterDTO } from "~/components/AdvancedSearch/domain/index.js";

interface SelectedFilterProps {
    filter: FilterDTO;
    onEdit: () => void;
    onDelete: () => void;
}

export const SelectedFilter = (props: SelectedFilterProps) => {
    return (
        <div
            role={"button"}
            className={cn(buttonVariants({ variant: "tertiary" }), "gap-xs cursor-pointer min-w-0")}
            onClick={props.onEdit}
        >
            <span className={"truncate max-w-sidebar-expanded"}>{props.filter.name}</span>
            <IconButton icon={<Close />} onClick={props.onDelete} size={"xs"} variant={"ghost"} />
        </div>
    );
};
