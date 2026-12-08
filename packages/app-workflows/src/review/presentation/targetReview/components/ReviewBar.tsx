import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Icon } from "@webiny/admin-ui";
import { Separator } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as TimelineIcon } from "@webiny/icons/timeline.svg";
import { REVIEW_NOTICE_ICONS } from "./reviewBarAppearance.js";
import { REVIEW_TILE_ICON_COLORS } from "./reviewBarAppearance.js";
import { REVIEW_TILE_ICONS } from "./reviewBarAppearance.js";
import { ReviewActionList } from "./ReviewActionList.js";
import { ReviewBarFrame } from "./ReviewBarFrame.js";
import { ReviewBarFailed } from "./ReviewBarFailed.js";
import { ReviewBarSkeleton } from "./ReviewBarSkeleton.js";
import type { ReviewBarLayout } from "./ReviewBarLayout.js";
import type { ReviewBarPrimaryAction } from "./ReviewBarPrimaryAction.js";
import { ReviewProgress } from "./ReviewProgress.js";
import { ReviewStepTag } from "./ReviewStepTag.js";
import { ReviewActionDialogs } from "../../actionDialog/components/ReviewActionDialogs.js";
import { RequestReviewDialog } from "../../requestReview/components/RequestReviewDialog.js";
import { toActionRequest } from "../../actionDialog/toActionRequest.js";
import type { TargetReviewPresenter } from "../abstractions.js";

export interface ReviewBarProps {
    presenter: TargetReviewPresenter.Interface;
    // The namespace of the bar's target; the action dialogs run on it (R353, R363).
    namespace: string;
    reviewsUrl: string | null;
    // Where the "Review requested" toast links; defaults to `reviewsUrl`.
    requestReviewsUrl?: string | null;
    onOpenDetails?: () => void;
    // "card" in the CMS, "strip" under the page editor's top bar (UI-7).
    layout?: ReviewBarLayout;
    // An app action shown first in the bar's actions, only once the review is finished and locks the revision.
    primaryAction?: ReviewBarPrimaryAction;
}

/*
 * The review bar card or strip (README 6, UI-6, UI-7): state tile, review state tag, message, meta, lock
 * text, the actions the server allows and the progress row.
 */
export const ReviewBar = createReactiveComponent(function ReviewBar(props: ReviewBarProps) {
    const {
        presenter,
        namespace,
        reviewsUrl,
        requestReviewsUrl = reviewsUrl,
        onOpenDetails,
        layout = "card",
        primaryAction
    } = props;
    const { vm } = presenter;

    if (vm.status === "noWorkflow") {
        return null;
    }
    if (vm.status === "loading") {
        return <ReviewBarSkeleton layout={layout} />;
    }
    if (vm.status === "failed") {
        return <ReviewBarFailed presenter={presenter} layout={layout} />;
    }

    const TileIcon = REVIEW_TILE_ICONS[vm.tile];
    const request = toActionRequest(vm.openAction);
    const target = { namespace: vm.namespace, targetRevisionId: vm.targetRevisionId };

    // A finished review (approved, force published or rejected) locks the revision and the bar tells the user to create a new one.
    const isFinished =
        vm.reviewKind === "approved" ||
        vm.reviewKind === "overridden" ||
        vm.reviewKind === "rejected";

    const inlineLock = layout === "strip";
    const hasMeta =
        vm.stepMeta !== null ||
        vm.stepStateTag !== null ||
        !!vm.ownerName ||
        (inlineLock && !!vm.lockText);

    const lockText = vm.lockText ? (
        <Text
            data-role={"review-bar-lock-text"}
            size={"sm"}
            className={"min-w-0 break-words text-neutral-strong"}
        >
            {vm.lockText}
        </Text>
    ) : null;

    let notice: React.ReactElement | null = null;
    if (vm.contentNotice !== null) {
        const NoticeIcon = REVIEW_NOTICE_ICONS[vm.contentNotice.icon];
        notice = (
            <Alert
                data-role={"content-notice"}
                role={"status"}
                type={"success"}
                variant={"subtle"}
                icon={<NoticeIcon />}
            >
                <Text size={"sm"}>{vm.contentNotice.text}</Text>
            </Alert>
        );
    }

    return (
        <>
            <ReviewBarFrame layout={layout} data-role={"review-bar"}>
                <div className={"flex flex-col gap-sm-plus"}>
                    <div className={"flex items-center gap-sm-plus"}>
                        <Icon
                            data-role={"review-bar-tile"}
                            icon={<TileIcon />}
                            label={""}
                            size={"lg"}
                            color={REVIEW_TILE_ICON_COLORS[vm.tile]}
                        />
                        <div className={"flex min-w-0 grow flex-col gap-xs"}>
                            <div className={"flex flex-wrap items-center gap-sm"}>
                                {vm.stateTag && (
                                    <Tag
                                        variant={vm.stateTag.variant}
                                        content={vm.stateTag.label}
                                    />
                                )}
                                <Text size={"md"} className={"min-w-0 break-words"}>
                                    {vm.message}
                                </Text>
                            </div>
                            {hasMeta && (
                                <div
                                    data-role={"review-bar-meta"}
                                    className={"flex flex-wrap items-center gap-sm-plus"}
                                >
                                    {vm.stepMeta !== null && vm.stepColor !== null ? (
                                        <Tag
                                            variant={"neutral-light"}
                                            content={vm.stepMeta}
                                            swatchColor={vm.stepColor}
                                        />
                                    ) : null}
                                    {vm.stepMeta !== null && vm.stepColor === null ? (
                                        <Text size={"sm"}>{vm.stepMeta}</Text>
                                    ) : null}
                                    {vm.stepStateTag && (
                                        <ReviewStepTag
                                            tag={vm.stepStateTag}
                                            tooltip={vm.stepStateTooltip}
                                        />
                                    )}
                                    {vm.ownerName ? (
                                        <Text size={"sm"} className={"text-neutral-strong"}>
                                            {`Owner: ${vm.ownerName}`}
                                        </Text>
                                    ) : null}
                                    {inlineLock ? lockText : null}
                                </div>
                            )}
                            {inlineLock ? null : lockText}
                        </div>
                        <div
                            data-role={"review-bar-actions"}
                            className={"flex flex-wrap items-center justify-end gap-sm"}
                        >
                            {primaryAction && isFinished && (
                                <Button
                                    data-role={"review-bar-primary-action"}
                                    variant={"primary"}
                                    text={primaryAction.label}
                                    disabled={primaryAction.disabled}
                                    onClick={primaryAction.onClick}
                                />
                            )}
                            <ReviewActionList
                                actions={vm.actions}
                                busy={vm.busy}
                                onSelect={(kind, stepId) => presenter.openAction(kind, stepId)}
                            />
                        </div>
                    </div>
                    {vm.progress && vm.progress.total > 0 && (
                        <>
                            <Separator />
                            <div
                                data-role={"review-bar-progress"}
                                className={"flex items-center justify-between gap-sm"}
                            >
                                <ReviewProgress progress={vm.progress} />
                                {onOpenDetails && (
                                    <Button
                                        variant={"ghost"}
                                        size={"sm"}
                                        text={"Review details"}
                                        icon={<TimelineIcon />}
                                        onClick={onOpenDetails}
                                    />
                                )}
                            </div>
                        </>
                    )}
                    {notice}
                </div>
            </ReviewBarFrame>
            {vm.openAction !== null && vm.openAction.kind === "request" && (
                <RequestReviewDialog
                    target={target}
                    reviewsUrl={requestReviewsUrl}
                    onConflict={() => presenter.refresh()}
                    onDone={() => presenter.actionDone()}
                    onClose={() => presenter.closeAction()}
                />
            )}
            <ReviewActionDialogs
                namespace={namespace}
                request={request}
                reviewsUrl={reviewsUrl}
                onConflict={() => presenter.refresh()}
                onDone={() => presenter.actionDone()}
                onClose={() => presenter.closeAction()}
            />
        </>
    );
});
