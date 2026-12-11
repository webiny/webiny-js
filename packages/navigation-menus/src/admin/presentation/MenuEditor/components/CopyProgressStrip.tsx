import React from "react";
import { observer } from "mobx-react-lite";
import { Button, Kbd, ProgressBar, Tag, Text } from "@webiny/admin-ui";
import { DisabledWithReason } from "../../components/DisabledWithReason.js";
import { CopyEditorPresenter } from "../CopyEditor/abstractions.js";

// Placeholder (7f Decision 4).
const NEXT_FLAGGED_TEXT = "Next flagged";

export interface CopyProgressStripProps {
    presenter: CopyEditorPresenter.Interface;
}

/**
 * The copy's progress, its flag counts and "Next flagged" above the panels (7f Decision 4). An
 * original shows only its flag counts and "Next flagged", and nothing without flags (A93).
 */
export const CopyProgressStrip = observer(({ presenter }: CopyProgressStripProps) => {
    const { vm } = presenter;
    if (!vm.reviewActive) {
        return null;
    }
    if (!vm.active && vm.flagCounts.length === 0) {
        return null;
    }
    const { progress } = vm;

    const nextFlagged = (
        <Button
            variant={"ghost"}
            size={"sm"}
            text={NEXT_FLAGGED_TEXT}
            icon={<Kbd keys={"J"} aria-hidden={"true"} />}
            iconPosition={"end"}
            aria-keyshortcuts={"J"}
            disabled={vm.nextFlaggedDisabledReason !== null}
            onClick={() => presenter.selectFlagged("next")}
        />
    );

    let progressBar: React.ReactElement | null = null;
    if (progress) {
        const progressText = `${progress.translated} of ${progress.nodes} nodes translated`;
        progressBar = (
            <ProgressBar
                value={progress.percent}
                getValueLabel={() => progressText}
                valuePosition={"end"}
                className={"w-80 max-w-full"}
            />
        );
    }

    let nextFlaggedControl = nextFlagged;
    if (vm.nextFlaggedDisabledReason) {
        nextFlaggedControl = (
            <DisabledWithReason reason={vm.nextFlaggedDisabledReason}>
                {nextFlagged}
            </DisabledWithReason>
        );
    }

    return (
        <div
            className={
                "flex flex-wrap items-center gap-x-lg gap-y-sm px-lg py-sm-extra border-b-sm border-neutral-dimmed bg-neutral-light"
            }
        >
            {progressBar}
            {vm.flagCounts.map(flag => (
                <Tag
                    key={flag.text}
                    variant={flag.variant}
                    className={"shrink-0"}
                    content={`${flag.text} · ${flag.count}`}
                />
            ))}
            <span className={"ml-auto"} />
            {vm.modeNote ? <Text>{vm.modeNote}</Text> : null}
            {nextFlaggedControl}
        </div>
    );
});
