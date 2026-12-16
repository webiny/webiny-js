import React from "react";
import { useCallback } from "react";
import { useEffect } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { EmptyState } from "@webiny/admin-ui";
import { OverlayLoader } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app";
import { useRouter } from "@webiny/app/router.js";
import { useRoute } from "@webiny/app/router.js";
import { Breadcrumb } from "@webiny/app-admin/config/AdminConfig/Breadcrumbs.js";
import { LeftPanel } from "@webiny/app-admin/components/SplitView/index.js";
import { RightPanel } from "@webiny/app-admin/components/SplitView/index.js";
import { SplitView } from "@webiny/app-admin/components/SplitView/index.js";
import { useNavigationMenusConfig } from "~/admin/config/useNavigationMenusConfig.js";
import { Routes } from "~/admin/routes.js";
import { MenuEditorPresenterFeature } from "~/admin/presentation/MenuEditor/feature.js";
import { LanguageCopiesDrawer } from "~/admin/presentation/LanguageCopies/components/LanguageCopiesDrawer.js";
import { DuplicateMenuDialog } from "~/admin/presentation/Lifecycle/components/DuplicateMenuDialog.js";
import { DetachCopyDialog } from "~/admin/presentation/Lifecycle/components/DetachCopyDialog.js";
import { CopyProgressStrip } from "./CopyProgressStrip.js";
import { DeleteDialogs } from "./DeleteDialogs.js";
import { EditorDialogs } from "./EditorDialogs.js";
import { EditorToolbar } from "./EditorToolbar.js";
import type { MenuEditorViewProps } from "./MenuEditorViewProps.js";
import { MenuSettingsDrawer } from "./MenuSettingsDrawer.js";
import { NodeFormPanel } from "./NodeFormPanel.js";
import { NodeTreePanel } from "./NodeTreePanel.js";
import { ReadOnlyAlerts } from "./ReadOnlyAlerts.js";
import { RevisionsDrawer } from "./RevisionsDrawer.js";
import { useEditorHotkeys } from "./useEditorHotkeys.js";
import { useEditorLeaveGuard } from "./useEditorLeaveGuard.js";
import { useEditorNotifier } from "./useEditorNotifier.js";
import type { OpenSettingsLevel } from "~/admin/presentation/Settings/OpenSettingsLevel.js";
import type { RevisionOpener } from "~/admin/presentation/MenuEditor/RevisionOpener.js";
import { DuplicatingMenuText } from "~/admin/presentation/MenuEditor/DuplicatingMenuText.js";

const LOAD_ERROR_TITLE = "This menu couldn't be loaded.";
const BACK_TEXT = "Back to menus";
const SPLIT_VIEW_NAMESPACE = "navigationMenus.editor";

type EditorRouteParams = Record<string, string>;

export const MenuEditorContent = createReactiveComponent(
    ({ menuId, revision, drawer }: MenuEditorViewProps) => {
        const { presenter } = useFeature(MenuEditorPresenterFeature);
        const notifier = useEditorNotifier();
        const { nodeTypes, settingsFields } = useNavigationMenusConfig();
        const { goToRoute } = useRouter();
        const { replaceRouteParams } = useRoute(Routes.Editor);

        const openRevision = useCallback<RevisionOpener>(
            revisionId => {
                if (revisionId === null) {
                    goToRoute(Routes.Editor, { menuId });
                    return;
                }
                goToRoute(Routes.Editor, { menuId, revision: revisionId });
            },
            [goToRoute, menuId]
        );

        // A changed value calls only its own setter; a config change does not load again.
        useEffect(() => {
            presenter.init({
                notifier,
                openRevision,
                nodeTypeConfigs: nodeTypes,
                settingsFieldConfigs: settingsFields
            });
        }, [presenter, notifier, openRevision, nodeTypes, settingsFields]);

        // One presenter per route: the scope's key mounts a new one on a new route.
        useEffect(() => {
            void presenter.load({ menuId, revision });
        }, [presenter, menuId, revision]);

        useEffect(() => {
            return () => presenter.dispose();
        }, [presenter]);

        /*
         * `drawer=settings` opens the drawer once the menu has loaded, then leaves the route; the scope
         * key has no `drawer`, so nothing remounts and a later load does not open it again.
         */
        const loaded = !presenter.vm.loading && presenter.vm.latestRevisionId !== null;
        useEffect(() => {
            if (drawer !== "settings" || !loaded) {
                return;
            }
            presenter.menuSettings.open();
            replaceRouteParams((params: EditorRouteParams) => {
                const next = { ...params };
                delete next.drawer;
                return next;
            });
        }, [presenter, drawer, loaded]);

        useEditorHotkeys({ presenter });
        useEditorLeaveGuard(presenter.vm.dirty);

        const { vm } = presenter;

        if (vm.loading) {
            return <OverlayLoader />;
        }
        if (vm.loadError) {
            return (
                <EmptyState
                    title={LOAD_ERROR_TITLE}
                    description={vm.loadError}
                    actions={
                        <Button
                            variant={"secondary"}
                            text={BACK_TEXT}
                            onClick={() => goToRoute(Routes.List)}
                        />
                    }
                />
            );
        }

        let openLevel: OpenSettingsLevel = null;
        if (vm.canReadSettings) {
            openLevel = scope => goToRoute(Routes.Settings, { scope });
        }

        return (
            <>
                {/* Inert while a write runs; the overlay is outside it. */}
                <div className={"contents"} inert={vm.savingText !== null}>
                    {/* `vm.title` falls back to the loaded title while the draft title is blank. */}
                    <Breadcrumb name="navigation.editor" label={vm.title} />
                    <EditorToolbar presenter={presenter} />
                    <ReadOnlyAlerts presenter={presenter} />
                    <CopyProgressStrip presenter={presenter.copyEditor} />
                    <SplitView namespace={SPLIT_VIEW_NAMESPACE}>
                        <LeftPanel span={5}>
                            <NodeTreePanel presenter={presenter} />
                        </LeftPanel>
                        <RightPanel span={7}>
                            <NodeFormPanel presenter={presenter} />
                        </RightPanel>
                    </SplitView>
                    <EditorDialogs presenter={presenter} />
                    <RevisionsDrawer presenter={presenter} />
                    <MenuSettingsDrawer presenter={presenter} onOpenLevel={openLevel} />
                    {/* "Open" goes through the route, so a dirty editor asks first (leave guard). */}
                    <LanguageCopiesDrawer
                        presenter={presenter.languageCopies}
                        onOpenMenu={copyMenuId => goToRoute(Routes.Editor, { menuId: copyMenuId })}
                    />
                    {/* "Duplicate as new menu" of the locked identifier and the menu actions. */}
                    <DuplicateMenuDialog
                        presenter={presenter.duplicate}
                        onDuplicated={(_group, title) => {
                            const text = DuplicatingMenuText.of(title);
                            notifier.success(text);
                        }}
                    />
                    <DetachCopyDialog presenter={presenter.detach} />
                    <DeleteDialogs presenter={presenter} />
                </div>
                {/* A write blocks the editor until it returns: no route change or edit meanwhile. */}
                {vm.savingText ? <OverlayLoader text={vm.savingText} /> : null}
            </>
        );
    }
);
