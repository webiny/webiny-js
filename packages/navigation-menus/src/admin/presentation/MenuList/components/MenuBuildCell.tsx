import React from "react";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { TimeAgo } from "@webiny/admin-ui";
import type { MenuListRow } from "~/admin/presentation/MenuList/abstractions.js";
import { NotBuiltReasonTooltip } from "./NotBuiltReasonTooltip.js";
import { ContextBuild } from "./ContextBuild.js";
import { GroupFailures } from "./GroupFailures.js";

export interface MenuBuildCellProps {
    row: MenuListRow;
}

export const MenuBuildCell = ({ row }: MenuBuildCellProps) => {
    if (row.context) {
        return <ContextBuild row={row} />;
    }
    const build = row.build;
    let state: React.ReactNode;
    switch (build.kind) {
        // A one-line Tag keeps the row height (Loader stacks its text).
        case "duplicating":
            state = (
                <Tag
                    variant={"neutral-muted"}
                    content={`Duplicating… ${build.created} of ${build.total}`}
                />
            );
            break;
        case "building":
            state = <Tag variant={"neutral-muted"} content={"Building…"} />;
            break;
        case "failed":
            state = <Tag variant={"destructive-light"} content={"Build failed"} />;
            break;
        case "built":
            state = (
                <Tag
                    variant={"success-light"}
                    content={
                        <>
                            {"Built "}
                            <TimeAgo datetime={build.builtAt} />
                        </>
                    }
                />
            );
            break;
        default:
            state = (
                <NotBuiltReasonTooltip reason={build.reason}>
                    <Text>{"Not built"}</Text>
                </NotBuiltReasonTooltip>
            );
    }
    return (
        <>
            {state}
            <GroupFailures failures={row.groupBuildFailures} />
        </>
    );
};
