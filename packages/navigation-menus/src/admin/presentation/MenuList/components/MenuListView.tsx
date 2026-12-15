import React from "react";
import { useEffect } from "react";
import { useMemo } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Tooltip } from "@webiny/admin-ui";
import { useToast } from "@webiny/admin-ui";
import { DiContainerProvider } from "@webiny/app";
import { useContainer } from "@webiny/app";
import { useFeature } from "@webiny/app";
import { useRouter } from "@webiny/app/router.js";
import { ListView } from "@webiny/app-admin/components/ListView/index.js";
import { ReactComponent as NavigationIcon } from "@webiny/icons/account_tree.svg";
import { ReactComponent as SettingsIcon } from "@webiny/icons/settings.svg";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import { Routes } from "~/admin/routes.js";
import { MenuListPresenterFeature } from "../feature.js";
import { NewMenuPresenterFeature } from "../../NewMenu/feature.js";
import { NewMenuDialog } from "../../NewMenu/components/NewMenuDialog.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import type { MenuListPresenter } from "../abstractions.js";
import { DetachCopyDialog } from "../../Lifecycle/components/DetachCopyDialog.js";
import { DuplicateMenuDialog } from "../../Lifecycle/components/DuplicateMenuDialog.js";
import { LanguageCopiesDrawer } from "../../LanguageCopies/components/LanguageCopiesDrawer.js";
import { SHARED_REASONS } from "../../sharedReasons.js";
import { MenuListFilters } from "./MenuListFilters.js";
import { MenuListTable } from "./MenuListTable.js";
import { CodeChangedLine } from "./CodeChangedLine.js";
import { MenuListEmpty } from "./MenuListEmpty.js";
import { MenuListLoadError } from "./MenuListLoadError.js";
import { MenuListNoMatch } from "./MenuListNoMatch.js";
import { DeleteMenuDialogs } from "../../Lifecycle/components/DeleteMenuDialogs.js";
import { useDetachCopy } from "./useDetachCopy.js";
import { DisabledWithReason } from "../../components/DisabledWithReason.js";

const TRUNCATED = "Showing the first 1,000 menus. Search or filter to find the others.";

interface PresenterProps {
    presenter: MenuListPresenter.Interface;
}

interface NewMenuButtonProps extends PresenterProps {
    onNewMenu: () => void;
}

/** "New menu" opens the dialog; disabled with the reason without `canCreate`. */
const NewMenuButton = createReactiveComponent(({ presenter, onNewMenu }: NewMenuButtonProps) => {
    const button = (
        <Button
            variant={"primary"}
            text={"New menu"}
            icon={<AddIcon />}
            disabled={!presenter.vm.permissions.canCreate}
            onClick={onNewMenu}
        />
    );
    if (presenter.vm.permissions.canCreate) {
        return button;
    }
    return (
        <DisabledWithReason reason={SHARED_REASONS.notAllowedToCreate}>{button}</DisabledWithReason>
    );
});

const HeaderActions = createReactiveComponent(({ presenter, onNewMenu }: NewMenuButtonProps) => {
    const { goToRoute } = useRouter();
    return (
        <>
            {presenter.vm.permissions.canReadSettings ? (
                <Tooltip
                    content={"Navigation settings"}
                    side={"bottom"}
                    trigger={
                        <IconButton
                            icon={<SettingsIcon />}
                            variant={"ghost"}
                            aria-label={"Navigation settings"}
                            onClick={() => goToRoute(Routes.Settings)}
                        />
                    }
                />
            ) : null}
            <NewMenuButton presenter={presenter} onNewMenu={onNewMenu} />
        </>
    );
});

const DeleteDialogs = createReactiveComponent(({ presenter }: PresenterProps) => {
    const detachCopy = useDetachCopy(presenter);
    // The blocked dialog steps aside while Detach is open, and comes back when it closes.
    if (presenter.detach.vm.open) {
        return null;
    }
    return <DeleteMenuDialogs presenter={presenter.delete} onDetach={detachCopy} />;
});

const MenuListViewInner = createReactiveComponent(() => {
    const { presenter } = useFeature(MenuListPresenterFeature);
    const { presenter: newMenu } = useFeature(NewMenuPresenterFeature);
    const { goToRoute } = useRouter();
    const toast = useToast();
    const onNewMenu = () => newMenu.open();

    const onDuplicated = (_group: MenuGroupData, title: string) => {
        toast.showSuccessToast({
            title: `${title} is being duplicated. It opens from the menu list once it's ready.`
        });
        void presenter.refresh();
    };

    useEffect(() => {
        presenter.init();
        return () => presenter.dispose();
    }, [presenter]);

    const { vm, actions } = presenter;
    const hasError = vm.list.error !== null;
    const showNoMatch = vm.list.emptyWithFilters && !hasError;

    const onClearFilters = () => {
        actions.filter.clearAll();
        actions.search.clear();
    };

    const noMatch = showNoMatch ? <MenuListNoMatch onClearFilters={onClearFilters} /> : undefined;
    const hideFooter = vm.list.empty && (hasError || showNoMatch);
    const footer = (
        <ListView.BottomBar meta={{ itemLabel: { singular: "menu", plural: "menus" } }} />
    );

    const loadError = <MenuListLoadError onRetry={() => void presenter.refresh()} />;

    let emptyState = (
        <MenuListEmpty newMenu={<NewMenuButton presenter={presenter} onNewMenu={onNewMenu} />} />
    );
    if (hasError) {
        emptyState = loadError;
    }

    return (
        <>
            <ListView
                list={vm.list}
                actions={presenter.actions}
                namespace={"navigationMenus.menuList"}
                showingFilters={true}
                header={
                    <ListView.Header
                        title={{ icon: <NavigationIcon />, text: "Menus" }}
                        search={{ placeholder: "Search menus" }}
                        actions={<HeaderActions presenter={presenter} onNewMenu={onNewMenu} />}
                    />
                }
                filters={<MenuListFilters languageOptions={vm.languageOptions} />}
                content={
                    <ListView.Content empty={emptyState} searchEmpty={noMatch}>
                        {hasError ? loadError : null}
                        {vm.codeChanged ? <CodeChangedLine text={vm.codeChanged} /> : null}
                        {vm.truncated ? (
                            <Alert type={"info"} variant={"subtle"}>
                                {TRUNCATED}
                            </Alert>
                        ) : null}
                        <MenuListTable presenter={presenter} />
                    </ListView.Content>
                }
                bottomBar={hideFooter ? undefined : footer}
            />
            <DeleteDialogs presenter={presenter} />
            <LanguageCopiesDrawer
                presenter={presenter.languageCopies}
                onOpenMenu={menuId => goToRoute(Routes.Editor, { menuId })}
            />
            <DetachCopyDialog presenter={presenter.detach} />
            <DuplicateMenuDialog presenter={presenter.duplicate} onDuplicated={onDuplicated} />
            <NewMenuDialog
                presenter={newMenu}
                onCreated={menuId => goToRoute(Routes.Editor, { menuId })}
            />
        </>
    );
});

/** The menu list: a fresh presenter per visit, in its own child container. */
export const MenuListView = () => {
    const container = useContainer();

    const scopedContainer = useMemo(() => {
        const child = container.createChildContainer();
        MenuListPresenterFeature.register(child);
        NewMenuPresenterFeature.register(child);
        return child;
    }, [container]);

    return (
        <DiContainerProvider container={scopedContainer}>
            <MenuListViewInner />
        </DiContainerProvider>
    );
};
