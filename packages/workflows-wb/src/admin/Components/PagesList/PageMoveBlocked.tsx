import React from "react";
import { useId } from "react";
import { Tooltip } from "@webiny/admin-ui";
import { OptionsMenuItem } from "@webiny/app-admin";
import { ReactComponent as MoveIcon } from "@webiny/icons/exit_to_app.svg";
import { MOVE_BLOCKED_IN_REVIEW } from "@webiny/workflows/admin/review/presentation/targetReview/moveBlockedInReview.js";

export const PageMoveBlocked = () => {
    const descriptionId = useId();

    return (
        <span aria-describedby={descriptionId}>
            <Tooltip
                content={MOVE_BLOCKED_IN_REVIEW}
                trigger={
                    <OptionsMenuItem
                        icon={<MoveIcon />}
                        label={"Move"}
                        disabled={true}
                        onAction={() => {}}
                    />
                }
            />
            <span id={descriptionId} className={"sr-only"}>
                {MOVE_BLOCKED_IN_REVIEW}
            </span>
        </span>
    );
};
