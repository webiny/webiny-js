import React from "react";
import { observer } from "mobx-react-lite";
import { Alert, List, Tag } from "@webiny/admin-ui";
import type { INavigationSettingsPresenter } from "../abstractions.js";

// Placeholders (plan 7d Decision 10).
const ERRORS_TEXT = "Errors";
const PRIORITY_TEXT = "The most specific wins: node, then menu, then language, then site-wide.";

export interface SettingsScopeListProps {
    presenter: INavigationSettingsPresenter;
}

/** Site-wide and the languages, each with "<n> set", and the note on which value wins. */
export const SettingsScopeList = observer(({ presenter }: SettingsScopeListProps) => {
    const { vm } = presenter;
    return (
        <div className={"flex flex-col gap-md"}>
            <List>
                {vm.scopes.map(scope => (
                    <List.Item
                        key={scope.id}
                        title={scope.label}
                        description={`${scope.setCount} set`}
                        selected={scope.id === vm.selectedScopeId}
                        onClick={() => presenter.selectScope(scope.id)}
                        actions={
                            scope.hasErrors ? (
                                <Tag variant={"destructive-light"} content={ERRORS_TEXT} />
                            ) : null
                        }
                    />
                ))}
            </List>
            <Alert type={"info"}>{PRIORITY_TEXT}</Alert>
        </div>
    );
});
