import React from "react";
import { observer } from "mobx-react-lite";
import { Button, Heading, List, Tag, Text } from "@webiny/admin-ui";
import { DisabledWithReason } from "../../components/DisabledWithReason.js";
import { CopyEditorPresenter } from "../CopyEditor/abstractions.js";
import { SYNC_OUTLINE } from "../../statusTag.js";

const MUTED = "text-neutral-strong";
// Placeholders (7f Decisions 13, 15; brief: "Deleted in this copy (struck through + Restore)").
const SECTION_TEXT = "Deleted in this copy";
const RESTORE_TEXT = "Restore";
const RESTORE_ALL_TEXT = "Restore all";
// Placeholder (7g Decision 13, answer 85).
const RESTORE_PENDING_TEXT = "Restore pending";

export interface DeletedInCopySectionProps {
    presenter: CopyEditorPresenter.Interface;
}

/** The nodes deleted in the copy, below the tree, with Restore (7f Decision 13). */
export const DeletedInCopySection = observer(({ presenter }: DeletedInCopySectionProps) => {
    const { vm } = presenter;
    if (!vm.active || vm.tombstones.length + vm.restored.length === 0) {
        return null;
    }
    // While saving or restoring there is no reason: the buttons are disabled on their own.
    const disabled = !vm.editable || vm.restoring || vm.restoreDisabledReason !== null;

    const withReason = (button: React.ReactElement): React.ReactElement => {
        if (!vm.restoreDisabledReason) {
            return button;
        }
        return <DisabledWithReason reason={vm.restoreDisabledReason}>{button}</DisabledWithReason>;
    };

    const restoreAll = (
        <Button
            variant={"ghost"}
            size={"sm"}
            text={RESTORE_ALL_TEXT}
            disabled={disabled}
            onClick={() => void presenter.restore(vm.tombstones.map(item => item.id))}
        />
    );

    return (
        <div className={"flex flex-col gap-sm"}>
            <div className={"flex items-center gap-sm"}>
                <Heading
                    level={6}
                >{`${SECTION_TEXT} (${vm.tombstones.length + vm.restored.length})`}</Heading>
                {vm.tombstones.length > 1 ? withReason(restoreAll) : null}
            </div>
            <List>
                {vm.tombstones.map(item => (
                    <List.Item
                        key={item.id}
                        title={
                            <Text className={item.titleIsTypeLabel ? MUTED : undefined}>
                                {item.title}
                            </Text>
                        }
                        actions={
                            <>
                                <Tag content={SECTION_TEXT} variant={"neutral-muted"} />
                                {withReason(
                                    <Button
                                        variant={"ghost"}
                                        size={"sm"}
                                        text={RESTORE_TEXT}
                                        disabled={disabled}
                                        onClick={() => void presenter.restore([item.id])}
                                    />
                                )}
                            </>
                        }
                    />
                ))}
                {vm.restored.map(item => (
                    <List.Item
                        key={item.id}
                        title={
                            <Text className={item.titleIsTypeLabel ? MUTED : undefined}>
                                {item.title}
                            </Text>
                        }
                        actions={<Tag content={RESTORE_PENDING_TEXT} variant={SYNC_OUTLINE} />}
                    />
                ))}
            </List>
        </div>
    );
});
