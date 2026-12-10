import React from "react";
import { observer } from "mobx-react-lite";
import { Alert, Icon, List, Tag, Text } from "@webiny/admin-ui";
import { ListView } from "@webiny/app-admin/components/ListView/index.js";
import { ReactComponent as ScopeIcon } from "@webiny/icons/language.svg";
import { ReactComponent as SiteWideIcon } from "@webiny/icons/public.svg";
import type { INavigationSettingsPresenter } from "../abstractions.js";
import { SettingsScopeItemTexts } from "../SettingsScopeItemTexts.js";

// Placeholders (plan 7d Decision 10).
const ERRORS_TEXT = "Errors";
const HEADER_TITLE = "Applies to";
const HEADER_DESCRIPTION = "Languages override site-wide";
const SITE_WIDE_ID = "global";
const SITE_WIDE_DESCRIPTION = "Default for every language";
const PRIORITY_TEXT = "The most specific wins: node, then menu, then language, then site-wide.";

export interface SettingsScopeListProps {
    presenter: INavigationSettingsPresenter;
}

/** Site-wide and the languages, each with "<n> set", and the note on which value wins. */
export const SettingsScopeList = observer(({ presenter }: SettingsScopeListProps) => {
    const { vm } = presenter;
    return (
        <div className={"flex flex-col gap-md"}>
            <ListView.Header title={{ icon: <ScopeIcon />, text: HEADER_TITLE }} />
            <div className={"px-lg"}>
                <Text size={"sm"} className={"text-neutral-strong"}>
                    {HEADER_DESCRIPTION}
                </Text>
            </div>
            <List>
                {vm.scopes.map(scope => {
                    const texts = SettingsScopeItemTexts.from(scope.setCount);
                    const isSiteWide = scope.id === SITE_WIDE_ID;
                    return (
                        <List.Item
                            key={scope.id}
                            sidePadding={"lg"}
                            icon={
                                isSiteWide ? (
                                    <Icon icon={<SiteWideIcon />} label={scope.label} />
                                ) : undefined
                            }
                            title={scope.label}
                            description={isSiteWide ? SITE_WIDE_DESCRIPTION : texts.description}
                            selected={scope.id === vm.selectedScopeId}
                            onClick={() => presenter.selectScope(scope.id)}
                            actions={
                                <>
                                    {scope.hasErrors ? (
                                        <Tag variant={"destructive-light"} content={ERRORS_TEXT} />
                                    ) : null}
                                    {texts.tag ? (
                                        <Tag variant={"accent-light"} content={texts.tag} />
                                    ) : null}
                                </>
                            }
                        />
                    );
                })}
            </List>
            <div className={"p-md"}>
                <Alert type={"info"} variant={"subtle"} size={"sm"}>
                    {PRIORITY_TEXT}
                </Alert>
            </div>
        </div>
    );
});
