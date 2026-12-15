import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Heading } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as SiteWideIcon } from "@webiny/icons/table_chart.svg";
import type { NavigationSettingsPresenter } from "~/admin/presentation/NavigationSettings/abstractions.js";
import { SettingsScopeItemTexts } from "~/admin/presentation/NavigationSettings/SettingsScopeItemTexts.js";

const HEADER_TITLE = "Applies to";
const HEADER_DESCRIPTION = "Languages override site-wide";
const SITE_WIDE_DESCRIPTION = "Default for every language";
const PRIORITY_TEXT = "The most specific wins: node, then menu, then language, then site-wide.";

export interface SettingsScopeListProps {
    presenter: NavigationSettingsPresenter.Interface;
}

/** Site-wide and the languages, each with "<n> set", and the note on which value wins. */
export const SettingsScopeList = createReactiveComponent(
    ({ presenter }: SettingsScopeListProps) => {
        const { vm } = presenter;
        return (
            <div className={"flex flex-col gap-md"}>
                <div className={"flex flex-col gap-xxs px-lg py-sm-plus"}>
                    <Heading level={6}>{HEADER_TITLE}</Heading>
                    <Text size={"sm"} className={"text-neutral-strong"}>
                        {HEADER_DESCRIPTION}
                    </Text>
                </div>
                <List>
                    {vm.scopes.map(scope => {
                        const texts = SettingsScopeItemTexts.from(scope.setCount, scope.errorCount);
                        const isSiteWide = scope.isSiteWide;
                        const tag = isSiteWide ? null : texts.tag;
                        return (
                            <List.Item
                                key={scope.id}
                                sidePadding={"lg"}
                                icon={
                                    isSiteWide ? (
                                        <List.Item.Icon
                                            icon={<SiteWideIcon />}
                                            label={scope.label}
                                        />
                                    ) : undefined
                                }
                                title={scope.label}
                                description={isSiteWide ? SITE_WIDE_DESCRIPTION : texts.description}
                                selected={scope.id === vm.selectedScopeId}
                                onClick={() => presenter.selectScope(scope.id)}
                                actions={
                                    <>
                                        {texts.errorTag ? (
                                            <Tag
                                                variant={"destructive-light"}
                                                content={texts.errorTag}
                                            />
                                        ) : null}
                                        {tag ? (
                                            <Tag variant={"accent-light"} content={tag} />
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
    }
);
