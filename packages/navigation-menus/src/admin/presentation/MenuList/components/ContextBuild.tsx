import React from "react";
import { Text } from "@webiny/admin-ui";
import { TimeAgo } from "@webiny/admin-ui";
import type { MenuListRow } from "../abstractions.js";
import type { MenuGroupBuildFailures } from "~/admin/domain/MenuBuildState.js";
import { NotBuiltReasonTooltip } from "./NotBuiltReasonTooltip.js";

export interface ContextBuildProps {
    row: MenuListRow;
}

const groupFailuresText = (failures: MenuGroupBuildFailures): string =>
    `${failures.failed} of ${failures.total} languages failed`;

export const ContextBuild = ({ row }: ContextBuildProps) => {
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
