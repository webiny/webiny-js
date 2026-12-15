import React from "react";
import { useEffect } from "react";
import { useMemo } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { EmptyState } from "@webiny/admin-ui";
import { OverlayLoader } from "@webiny/admin-ui";
import { DiContainerProvider } from "@webiny/app";
import { useContainer } from "@webiny/app";
import { useFeature } from "@webiny/app";
import { useRouter } from "@webiny/app/router.js";
import { useRoute } from "@webiny/app/router.js";
import { Breadcrumb } from "@webiny/app-admin/config/AdminConfig/Breadcrumbs.js";
import { LeftPanel } from "@webiny/app-admin/components/SplitView/index.js";
import { RightPanel } from "@webiny/app-admin/components/SplitView/index.js";
import { SplitView } from "@webiny/app-admin/components/SplitView/index.js";
import { NavigationMenusWithConfig } from "~/admin/config/NavigationMenusConfig.js";
import { useNavigationMenusConfig } from "~/admin/config/useNavigationMenusConfig.js";
import { Routes } from "~/admin/routes.js";
import { MenuEditorPresenterFeature } from "../feature.js";
import { LanguageCopiesDrawer } from "../../LanguageCopies/components/LanguageCopiesDrawer.js";
import { DuplicateMenuDialog } from "../../Lifecycle/components/DuplicateMenuDialog.js";
import { DetachCopyDialog } from "../../Lifecycle/components/DetachCopyDialog.js";
import { SHARED_REASONS } from "../../sharedReasons.js";
import type { MenuEditorPresenter } from "../abstractions.js";
import { CopyProgressStrip } from "./CopyProgressStrip.js";
import { DeleteDialogs } from "./DeleteDialogs.js";
import { EditorDialogs } from "./EditorDialogs.js";
import { EditorToolbar } from "./EditorToolbar.js";
import { MenuSettingsDrawer } from "./MenuSettingsDrawer.js";
import { NodeFormPanel } from "./NodeFormPanel.js";
import { NodeTreePanel } from "./NodeTreePanel.js";
import { RevisionsDrawer } from "./RevisionsDrawer.js";
import { useEditorHotkeys } from "./useEditorHotkeys.js";
import { useEditorLeaveGuard } from "./useEditorLeaveGuard.js";
import { useEditorNotifier } from "./useEditorNotifier.js";
import type { OpenSettingsLevel } from "../../Settings/OpenSettingsLevel.js";

const LOAD_ERROR_TITLE = "This menu couldn't be loaded.";
const BACK_TEXT = "Back to menus";
const SPLIT_VIEW_NAMESPACE = "navigationMenus.editor";
const duplicatedText = (title: string): string =>
    `${title} is being duplicated. It opens from the menu list once it's ready.`;

export interface MenuEditorViewProps {
    menuId: string;
    revision: string | null;
    drawer: "settings" | null;
}

type EditorRouteParams = Record<string, string>;

interface EditorProps {
    presenter: MenuEditorPresenter.Interface;
}

const revisionText = (version: number): string =>
    `You're viewing revision ${version}. Open the latest revision to edit.`;

const ReadOnlyAlerts = createReactiveComponent(({ presenter }: EditorProps) => {
    const { vm } = presenter;
    return (
        <>
            {vm.viewingRevision ? (
                <Alert type={"info"}>{revisionText(vm.viewingRevision.version)}</Alert>
            ) : null}
            {vm.duplicating ? (
                <Alert type={"info"}>{SHARED_REASONS.duplicatingReadOnly}</Alert>
            ) : null}
        </>
    );
});

const MenuEditorContent = createReactiveComponent(
    ({ menuId, revision, drawer }: MenuEditorViewProps) => {
        const { presenter } = useFeature(MenuEditorPresenterFeature);
        const notifier = useEditorNotifier();
        const { nodeTypes, settingsFields } = useNavigationMenusConfig();
        const { goToRoute } = useRouter();
        const { replaceRouteParams } = useRoute(Routes.Editor);

        useEffect(() => {
            presenter.setNotifier(notifier);
        }, [presenter, notifier]);

        useEffect(() => {
            presenter.setRevisionOpener(revisionId => {
                if (revisionId === null) {
                    goToRoute(Routes.Editor, { menuId });
                    return;
                }
                goToRoute(Routes.Editor, { menuId, revision: revisionId });
            });
        }, [presenter, goToRoute, menuId]);

        useEffect(() => {
            presenter.setNodeTypeConfigs(nodeTypes);
        }, [presenter, nodeTypes]);

        useEffect(() => {
            presenter.setSettingsFieldConfigs(settingsFields);
        }, [presenter, settingsFields]);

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
                        onDuplicated={(_group, title) => notifier.success(duplicatedText(title))}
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

/** One route's editor: a transient presenter in its own child container. */
const MenuEditorScope = (props: MenuEditorViewProps) => {
    const container = useContainer();

    const scopedContainer = useMemo(() => {
        const child = container.createChildContainer();
        MenuEditorPresenterFeature.register(child);
        return child;
    }, [container]);

    return (
        <NavigationMenusWithConfig>
            <DiContainerProvider container={scopedContainer}>
                <MenuEditorContent {...props} />
            </DiContainerProvider>
        </NavigationMenusWithConfig>
    );
};

/**
 * The menu editor: one presenter per route. A language switch, a revision "Open"
 * or Back mounts a new scope, so a load of the route before can't show its menu here.
 */
export const MenuEditorView = (props: MenuEditorViewProps) => (
    <MenuEditorScope key={`${props.menuId}:${props.revision ?? "latest"}`} {...props} />
);
