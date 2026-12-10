import React from "react";
import { observer } from "mobx-react-lite";
import { Accordion, Alert, List, Loader, Tag } from "@webiny/admin-ui";
import type { CopyLineVm, ILanguageCopiesPresenter } from "../abstractions.js";

export interface SourceChangesItemProps {
    presenter: ILanguageCopiesPresenter;
    line: CopyLineVm;
}

/** "What changed in <original language> since the last sync", loaded when it opens (Decision 6). */
export const SourceChangesItem = observer(({ presenter, line }: SourceChangesItemProps) => {
    const changes = line.changes;
    if (!changes) {
        return null;
    }
    return (
        <Accordion>
            <Accordion.Item
                title={changes.title}
                open={changes.open}
                onOpenChange={open => presenter.toggleChanges(line.menuId, open)}
            >
                {changes.loading ? <Loader /> : null}
                {changes.error ? (
                    <Alert type={"danger"} variant={"subtle"}>
                        {changes.error}
                    </Alert>
                ) : null}
                <List>
                    {changes.items.map((item, index) => (
                        <List.Item
                            key={`${index}-${item.title}`}
                            title={item.title}
                            actions={
                                <Tag content={item.kindText} variant={item.variant as never} />
                            }
                        />
                    ))}
                </List>
            </Accordion.Item>
        </Accordion>
    );
});
