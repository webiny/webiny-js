import React from "react";
import { Button } from "@webiny/admin-ui";
import { Heading } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { HasPermission } from "@webiny/background-tasks/admin/presentation/security/HasPermission.js";
import type { ReviewAttemptVm } from "../abstractions.js";
import type { AttemptOutcomeTone } from "../AttemptOutcomeTone.js";
import type { TargetReviewTagVariant } from "../../targetReview/abstractions.js";
import { ReviewStateTag } from "~/admin/review/presentation/targetReview/ReviewStateTag.js";
import { StepState } from "~/shared/review/StepState.js";

const OUTCOME_VARIANTS: Record<AttemptOutcomeTone, TargetReviewTagVariant> = {
    failed: "destructive-light",
    approved: "success-light",
    rejected: ReviewStateTag.forStep(StepState.Rejected).variant,
    running: "accent-light",
    overridden: ReviewStateTag.forStep(StepState.Overridden).variant
};

export interface ReviewStepAttemptsProps {
    attempts: ReviewAttemptVm[];
    onOpenTask(taskId: string): void;
}

// The attempts of an AI or automation step, oldest first, each with its outcome and task link.
export const ReviewStepAttempts = (props: ReviewStepAttemptsProps) => {
    return (
        <div data-role={"attempts"} className={"flex flex-col gap-xs"}>
            <div className={"px-md"}>
                <Heading level={6}>{"Attempts"}</Heading>
            </div>
            <List>
                {props.attempts.map(attempt => {
                    const taskId = attempt.taskId;
                    let actions: React.ReactNode = undefined;
                    if (attempt.showTaskLink && taskId !== null) {
                        actions = (
                            <HasPermission entity={"task"}>
                                <Button
                                    variant={"link"}
                                    size={"sm"}
                                    text={"Background task"}
                                    onClick={() => props.onOpenTask(taskId)}
                                />
                            </HasPermission>
                        );
                    }
                    return (
                        <List.Item
                            key={attempt.number}
                            icon={
                                <Tag
                                    variant={OUTCOME_VARIANTS[attempt.outcomeTone]}
                                    content={attempt.outcome}
                                />
                            }
                            title={
                                <>
                                    <span>{attempt.numberText}</span> <span>{attempt.span}</span>
                                </>
                            }
                            description={attempt.reason ?? undefined}
                            actions={actions}
                        />
                    );
                })}
            </List>
        </div>
    );
};
