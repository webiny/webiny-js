import React from "react";
import { Tag } from "@webiny/admin-ui";
import type { MenuGroupBuildFailures } from "~/admin/domain/MenuBuildState.js";
import { GroupFailuresText } from "~/admin/presentation/MenuList/GroupFailuresText.js";

export interface GroupFailuresProps {
    failures: MenuGroupBuildFailures | null;
}

/** The original's group summary as a destructive tag, not repeated on the copies. */
export const GroupFailures = ({ failures }: GroupFailuresProps) => {
    if (!failures) {
        return null;
    }
    return <Tag variant={"destructive-light"} content={GroupFailuresText.of(failures)} />;
};
