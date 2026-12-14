import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Heading } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { DisabledWithReason } from "../../components/DisabledWithReason.js";
import { CopyEditorPresenter } from "../CopyEditor/abstractions.js";
import { STATUS_STRONG } from "../../statusTag.js";

const MUTED = "text-neutral-strong";
const SECTION_TEXT = "Deleted in this copy";
const RESTORE_TEXT = "Restore";
const RESTORE_ALL_TEXT = "Restore all";
const RESTORE_PENDING_TEXT = "Restore pending";

export interface DeletedInCopySectionProps {
    presenter: CopyEditorPresenter.Interface;
}

export const DeletedInCopySection = createReactiveComponent(
    ({ presenter }: DeletedInCopySectionProps) => {
        const { vm } = presenter;
        if (!vm.active || vm.tombstones.length === 0) {
            return null;
        }
        // While saving or restoring there is no reason: the buttons are disabled on their own.
        const disabled = !vm.editable || vm.restoring || vm.restoreDisabledReason !== null;
        // A restore-pending node waits for the next sync; Restore all leaves it out.
        const restorableIds = vm.tombstones
            .filter(item => !item.restorePending)
            .map(item => item.id);

        const withReason = (button: React.ReactElement): React.ReactElement => {
            if (!vm.restoreDisabledReason) {
                return button;
            }
            return (
                <DisabledWithReason reason={vm.restoreDisabledReason}>{button}</DisabledWithReason>
            );
        };

        const restoreAll = (
            <Button
                variant={"ghost"}
                size={"sm"}
                text={RESTORE_ALL_TEXT}
                disabled={disabled}
                onClick={() => void presenter.restore(restorableIds)}
            />
        );

        return (
            <div className={"flex flex-col gap-sm"}>
                <div className={"flex items-center gap-sm"}>
                    <Heading level={6}>{`${SECTION_TEXT} (${vm.tombstones.length})`}</Heading>
                    {restorableIds.length > 1 ? withReason(restoreAll) : null}
                </div>
                <List>
                    {vm.tombstones.map(item => {
                        let actions: React.ReactElement;
                        if (item.restorePending) {
                            actions = (
                                <Tag content={RESTORE_PENDING_TEXT} variant={STATUS_STRONG} />
                            );
                        } else {
                            actions = (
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
                            );
                        }
                        return (
                            <List.Item
                                key={item.id}
                                title={
                                    <Text className={item.titleIsTypeLabel ? MUTED : undefined}>
                                        {item.title}
                                    </Text>
                                }
                                actions={actions}
                            />
                        );
                    })}
                </List>
            </div>
        );
    }
);
