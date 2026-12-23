import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Accordion } from "@webiny/admin-ui";
import { Alert } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Loader } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { CopyLineVm } from "~/admin/presentation/LanguageCopies/abstractions.js";
import type { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/abstractions.js";

const NO_CHANGES_TEXT = "No changes since the last sync.";

export interface SourceChangesItemProps {
    presenter: LanguageCopiesPresenter.Interface;
    line: CopyLineVm;
}

export const SourceChangesItem = createReactiveComponent(
    ({ presenter, line }: SourceChangesItemProps) => {
        const changes = line.changes;
        if (!changes) {
            return null;
        }
        const noChanges = changes.loaded && !changes.error && changes.items.length === 0;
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
                    {noChanges ? <Text as={"div"}>{NO_CHANGES_TEXT}</Text> : null}
                    <List>
                        {changes.items.map(item => (
                            <List.Item
                                key={item.key}
                                title={item.title}
                                description={
                                    <div className={"flex flex-col gap-xs-plus"}>
                                        {item.description}
                                        <div className={"flex flex-wrap gap-xs-plus"}>
                                            {item.tags.map(tag => (
                                                <Tag
                                                    key={tag.text}
                                                    content={tag.text}
                                                    variant={tag.variant}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                }
                            />
                        ))}
                    </List>
                </Accordion.Item>
            </Accordion>
        );
    }
);
