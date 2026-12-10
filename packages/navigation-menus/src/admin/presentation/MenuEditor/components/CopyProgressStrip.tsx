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

    return (
        <div className={"flex items-center gap-sm"}>
            {progress ? (
                <>
                    <ProgressBar value={Math.round((progress.translated / progress.nodes) * 100)} />
                    <Text>{`${progress.translated} of ${progress.nodes} nodes translated`}</Text>
                </>
            ) : null}
            {vm.flagCounts.map(flag => (
                <Tag
                    key={flag.text}
                    variant={flag.variant}
                    content={`${flag.text} · ${flag.count}`}
                />
            ))}
            {vm.publishesAtFull ? <Text>{PUBLISHES_AT_FULL_TEXT}</Text> : null}
            {vm.nextFlaggedDisabledReason ? (
                <DisabledWithReason reason={vm.nextFlaggedDisabledReason}>
                    {nextFlagged}
                </DisabledWithReason>
            ) : (
                nextFlagged
            )}
        </div>
    );
});
