import React from "react";
import { observer } from "mobx-react-lite";
import { Button, Kbd, ProgressBar, Tag, Text } from "@webiny/admin-ui";
import { DisabledWithReason } from "../../MenuList/components/DisabledWithReason.js";
import { CopyEditorPresenter } from "../CopyEditor/abstractions.js";

// Placeholders (7f Decision 4).
const PUBLISHES_AT_FULL_TEXT = "Publishes by itself at 100%";
const NEXT_FLAGGED_TEXT = "Next flagged";

export interface CopyProgressStripProps {
    presenter: CopyEditorPresenter.Interface;
}

/** The copy's progress, its flag counts and "Next flagged" above the panels (7f Decision 4). */
export const CopyProgressStrip = observer(({ presenter }: CopyProgressStripProps) => {
    const { vm } = presenter;
    if (!vm.active) {
        return null;
    }
    const { progress } = vm;

    const nextFlagged = (
        <Button
            variant={"ghost"}
            size={"sm"}
            text={NEXT_FLAGGED_TEXT}
            icon={<Kbd keys={"J"} />}
            iconPosition={"end"}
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
        <div className={"flex flex-col gap-sm"}>
            {progressBar}
            <div className={"flex flex-wrap items-center gap-sm"}>
                {vm.flagCounts.map(flag => (
                    <Tag
                        key={flag.text}
                        variant={flag.variant}
                        className={"shrink-0"}
                        content={`${flag.text} · ${flag.count}`}
                    />
                ))}
                {vm.publishesAtFull ? <Text>{PUBLISHES_AT_FULL_TEXT}</Text> : null}
                {nextFlaggedControl}
            </div>
        </div>
    );
});
