import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Drawer } from "@webiny/admin-ui";
import { Tabs } from "@webiny/admin-ui";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { MenuSettingsGeneralTab } from "./MenuSettingsGeneralTab.js";
import { MenuSettingsUrlsTab } from "./MenuSettingsUrlsTab.js";
import type { OpenSettingsLevel } from "~/admin/presentation/Settings/OpenSettingsLevel.js";

const DRAWER_TITLE = "Menu settings";
const GENERAL_TEXT = "General";
const URLS_TEXT = "URLs";
const URLS_TAB = "urls";

export interface MenuSettingsDrawerProps {
    presenter: MenuEditorPresenter.Interface;
    /** Opens the navigation settings of a scope id; null shows no link. */
    onOpenLevel: OpenSettingsLevel;
}

/**
 * The menu settings drawer, opened by the toolbar's "Menu settings" button. Edits
 * apply to the menu draft at once; the editor's Save saves them with the revision.
 */
export const MenuSettingsDrawer = createReactiveComponent(
    ({ presenter, onOpenLevel }: MenuSettingsDrawerProps) => {
        const { menuSettings } = presenter;
        const { vm } = menuSettings;
        return (
            <Drawer
                open={vm.open}
                onOpenChange={open => {
                    if (!open) {
                        menuSettings.close();
                    }
                }}
                title={DRAWER_TITLE}
            >
                <Tabs
                    value={vm.tab}
                    onValueChange={value =>
                        menuSettings.setTab(value === URLS_TAB ? "urls" : "general")
                    }
                    tabs={[
                        <Tabs.Tab
                            key={"general"}
                            value={"general"}
                            trigger={GENERAL_TEXT}
                            content={<MenuSettingsGeneralTab presenter={menuSettings} />}
                        />,
                        <Tabs.Tab
                            key={URLS_TAB}
                            value={URLS_TAB}
                            trigger={URLS_TEXT}
                            content={
                                <MenuSettingsUrlsTab
                                    presenter={menuSettings}
                                    onOpenLevel={onOpenLevel}
                                />
                            }
                        />
                    ]}
                />
            </Drawer>
        );
    }
);
