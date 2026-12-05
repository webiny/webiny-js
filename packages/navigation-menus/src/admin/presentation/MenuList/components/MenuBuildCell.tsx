import React from "react";
import { Loader, Tag, Text, TimeAgo } from "@webiny/admin-ui";
import type { MenuListRow } from "../abstractions.js";
import type { MenuGroupBuildFailures } from "../menuBuildState.js";

export interface MenuBuildCellProps {
    row: MenuListRow;
}

interface GroupFailuresProps {
    failures: MenuGroupBuildFailures | null;
    className?: string;
}

/** The original's group summary (designer answer 7), not repeated on the copies. */
const GroupFailures = ({ failures, className }: GroupFailuresProps) => {
    if (!failures) {
        return null;
    }
    return (
        <Text as={"div"} size={"sm"} className={className}>
            {`${failures.failed} of ${failures.total} languages failed`}
        </Text>
    );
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
            text = "Not built";
    }
    return (
        <>
            <Text className={"text-neutral-strong"}>{text}</Text>
            <GroupFailures failures={row.groupBuildFailures} className={"text-neutral-strong"} />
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
        case "duplicating":
            state = <Loader size={"xs"} text={`Duplicating… ${build.created} of ${build.total}`} />;
            break;
        case "building":
            state = <Loader size={"xs"} text={"Building…"} />;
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
            state = <Text>{"Not built"}</Text>;
    }
    return (
        <>
            {state}
            <GroupFailures failures={row.groupBuildFailures} />
        </>
    );
};
