import React from "react";
import { Tag, Text, Tooltip, TimeAgo } from "@webiny/admin-ui";
import type { MenuListRow } from "../abstractions.js";
import type { MenuGroupBuildFailures } from "../menuBuildState.js";

export interface MenuBuildCellProps {
    row: MenuListRow;
}

interface GroupFailuresProps {
    failures: MenuGroupBuildFailures | null;
}

const groupFailuresText = (failures: MenuGroupBuildFailures): string =>
    `${failures.failed} of ${failures.total} languages failed`;

/** The original's group summary as a destructive tag (designer answer 7), not repeated on the copies. */
const GroupFailures = ({ failures }: GroupFailuresProps) => {
    if (!failures) {
        return null;
    }
    return <Tag variant={"destructive-light"} content={groupFailuresText(failures)} />;
};

interface NotBuiltReasonProps {
    reason: string | null;
    children: React.ReactNode;
}

/** The reason as a tooltip on "Not built" (as `CopyTag` does), when there is one. */
const NotBuiltReasonTooltip = ({ reason, children }: NotBuiltReasonProps) => {
    if (!reason) {
        return <>{children}</>;
    }
    return <Tooltip content={reason} trigger={children} />;
};

/** A root kept as context: the same states as text, muted (designer answer 5). */
const ContextBuild = ({ row }: MenuBuildCellProps) => {
    const build = row.build;
    let text: React.ReactNode;
    switch (build.kind) {
        case "duplicating":
            text = `Duplicating… ${build.created} of ${build.total}`;
            break;
        case "building":
            text = "Building…";
            break;
        case "failed":
            text = "Build failed";
            break;
        case "built":
            text = (
                <>
                    {"Built "}
                    <TimeAgo datetime={build.builtAt} />
                </>
            );
            break;
        default:
            text = (
                <NotBuiltReasonTooltip reason={build.reason}>{"Not built"}</NotBuiltReasonTooltip>
            );
    }
    return (
        <>
            <Text className={"text-neutral-strong"}>{text}</Text>
            {row.groupBuildFailures ? (
                <Text as={"div"} className={"text-neutral-strong"}>
                    {groupFailuresText(row.groupBuildFailures)}
                </Text>
            ) : null}
        </>
    );
};

/** The row's own build status (designer answer 7). */
export const MenuBuildCell = ({ row }: MenuBuildCellProps) => {
    if (row.context) {
        return <ContextBuild row={row} />;
    }
    const build = row.build;
    let state: React.ReactNode;
    switch (build.kind) {
        // A one-line Tag keeps the row height (Loader stacks its text); placeholder for the designer.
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
