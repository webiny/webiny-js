import React from "react";
import { List } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { TimeAgo } from "@webiny/admin-ui";
import { CURRENT_REVISION_VARIANT } from "~/admin/presentation/statusTag.js";
import { RevisionText } from "~/admin/presentation/MenuEditor/Revisions/RevisionText.js";
import { RevisionActions } from "./RevisionActions.js";
import type { RevisionActionsProps } from "./RevisionActions.js";

const CURRENT_TEXT = "Current";

export const RevisionItem = ({ presenter, row, onDelete }: RevisionActionsProps) => {
    let by: string | null = null;
    if (row.syncedFrom) {
        by = `${row.syncedFrom} · `;
    } else if (row.savedBy) {
        by = `${row.savedBy} · `;
    }
    const saved = (
        <>
            {by}
            <TimeAgo datetime={row.savedOn} />
        </>
    );

    return (
        <List.Item
            title={
                <>
                    {RevisionText.title(row.version)}{" "}
                    <span className={"inline-flex gap-sm"}>
                        <Tag variant={row.statusTag.variant} content={row.statusTag.text} />
                        {row.isCurrent ? (
                            <Tag variant={CURRENT_REVISION_VARIANT} content={CURRENT_TEXT} />
                        ) : null}
                    </span>
                </>
            }
            description={saved}
            selected={row.isCurrent}
            actions={<RevisionActions presenter={presenter} row={row} onDelete={onDelete} />}
        />
    );
};
