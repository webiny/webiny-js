import React from "react";
import { useEffect } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { useToast } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app";
import { useRouter } from "@webiny/app/router.js";
import { ListView } from "@webiny/app-admin/components/ListView/index.js";
import { ReactComponent as NavigationIcon } from "@webiny/icons/account_tree.svg";
import { Routes } from "~/admin/routes.js";
import { MenuListPresenterFeature } from "~/admin/presentation/MenuList/feature.js";
import { NewMenuPresenterFeature } from "~/admin/presentation/NewMenu/feature.js";
import { NewMenuDialog } from "~/admin/presentation/NewMenu/components/NewMenuDialog.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import { DetachCopyDialog } from "~/admin/presentation/Lifecycle/components/DetachCopyDialog.js";
import { DuplicateMenuDialog } from "~/admin/presentation/Lifecycle/components/DuplicateMenuDialog.js";
import { LanguageCopiesDrawer } from "~/admin/presentation/LanguageCopies/components/LanguageCopiesDrawer.js";
import { DuplicatingMenuText } from "~/admin/presentation/MenuEditor/DuplicatingMenuText.js";
import { MenuListFilters } from "./MenuListFilters.js";
import { MenuListTable } from "./MenuListTable.js";
import { CodeChangedLine } from "./CodeChangedLine.js";
import { DeleteDialogs } from "./DeleteDialogs.js";
import { HeaderActions } from "./HeaderActions.js";
import { MenuListEmpty } from "./MenuListEmpty.js";
import { MenuListLoadError } from "./MenuListLoadError.js";
import { MenuListNoMatch } from "./MenuListNoMatch.js";
import { NewMenuButton } from "./NewMenuButton.js";

const TRUNCATED = "Showing the first 1,000 menus. Search or filter to find the others.";

export const MenuListViewInner = createReactiveComponent(() => {
    const { presenter } = useFeature(MenuListPresenterFeature);
    const { presenter: newMenu } = useFeature(NewMenuPresenterFeature);
    const { goToRoute } = useRouter();
    const toast = useToast();
    const onNewMenu = () => newMenu.open();

    const onDuplicated = (_group: MenuGroupData, menuTitle: string) => {
        const title = DuplicatingMenuText.of(menuTitle);
        toast.showSuccessToast({ title });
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
