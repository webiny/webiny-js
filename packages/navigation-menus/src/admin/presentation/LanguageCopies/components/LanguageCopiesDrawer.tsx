import React from "react";
import { observer } from "mobx-react-lite";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Drawer } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Loader } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import type { ILanguageCopiesPresenter } from "../abstractions.js";
import { OptionalDisabledReason } from "../../components/OptionalDisabledReason.js";
import { DetachCopyDialog } from "../../Lifecycle/components/DetachCopyDialog.js";
import { CopyLineItem } from "./CopyLineItem.js";
import { CreateCopyDialog } from "./CreateCopyDialog.js";

const DRAWER_TITLE = "Language copies";
const CREATE_TEXT = "Create language copy";

export interface LanguageCopiesDrawerProps {
    presenter: ILanguageCopiesPresenter;
    /** The host navigates through its own leave guard. */
    onOpenMenu(menuId: string): void;
}

/**
 * The language copies drawer (Decision 6), its create dialog and its Detach dialog (A63); the list
 * and the editor render it.
 */
export const LanguageCopiesDrawer = observer(
    ({ presenter, onOpenMenu }: LanguageCopiesDrawerProps) => {
        const { vm } = presenter;
        const create = (
            <Button
                variant={"primary"}
                text={CREATE_TEXT}
                disabled={vm.createDisabledReason !== null || vm.loading || vm.root === null}
                onClick={() => presenter.openCreate()}
            />
        );

        return (
            <>
                <Drawer
                    open={vm.open}
                    onOpenChange={open => {
                        if (!open) {
                            presenter.close();
                        }
                    }}
                    title={DRAWER_TITLE}
                    actions={
                        <OptionalDisabledReason reason={vm.createDisabledReason}>
                            {create}
                        </OptionalDisabledReason>
                    }
                >
                    {vm.loadError ? (
                        <Alert type={"danger"} variant={"subtle"}>
                            {vm.loadError}
                        </Alert>
                    ) : null}
                    {vm.loading ? <Loader /> : null}
                    {vm.root ? (
                        <List>
                            <List.Item
                                title={vm.root.label}
                                description={vm.root.title}
                                actions={
                                    <Tag
                                        content={vm.root.status.text}
                                        variant={vm.root.status.variant}
                                    />
                                }
                            />
                        </List>
                    ) : null}
                    {/* A54: 12 px between the copy blocks; each block keeps its own row gap. */}
                    <div className={"flex flex-col gap-sm-extra"}>
                        {vm.copies.map(line => (
                            <CopyLineItem
                                key={line.menuId}
                                presenter={presenter}
                                line={line}
                                onOpenMenu={onOpenMenu}
                            />
                        ))}
                    </div>
                </Drawer>
                <CreateCopyDialog presenter={presenter} />
                {/* A copy block's Detach (A63). */}
                <DetachCopyDialog presenter={presenter.detach} />
            </>
        );
    }
);
