import React from "react";
import { ReactComponent as CanceledIcon } from "@webiny/icons/cancel.svg";
import { ReactComponent as DoneIcon } from "@webiny/icons/check_circle.svg";
import { ReactComponent as FailedIcon } from "@webiny/icons/error.svg";
import { ReactComponent as NotReachedIcon } from "@webiny/icons/remove_circle_outline.svg";
import { ReactComponent as WaitingIcon } from "@webiny/icons/schedule.svg";
import { ReactComponent as RunningIcon } from "@webiny/icons/sync.svg";
import type { MoveStepStatus } from "~/admin/domain/TenantMove.js";

const ICONS: Record<MoveStepStatus, [React.ComponentType<React.SVGProps<SVGSVGElement>>, string]> =
    {
        done: [DoneIcon, "fill-success"],
        running: [RunningIcon, "fill-accent-default animate-spin [animation-direction:reverse]"],
        failed: [FailedIcon, "fill-destructive"],
        canceled: [CanceledIcon, "fill-neutral-strong"],
        waiting: [WaitingIcon, "fill-neutral-strong"],
        notReached: [NotReachedIcon, "fill-neutral-strong"]
    };

interface StepIconProps {
    status: MoveStepStatus;
}

/* Only repeats the text next to it. */
export const StepIcon = ({ status }: StepIconProps) => {
    const [Icon, className] = ICONS[status];
    return <Icon aria-hidden={true} className={`size-md-plus shrink-0 ${className}`} />;
};
