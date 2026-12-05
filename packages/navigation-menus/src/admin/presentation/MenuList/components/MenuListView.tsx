import React, { useEffect, useMemo } from "react";
import { observer } from "mobx-react-lite";
import { Alert, Button, IconButton, Tooltip } from "@webiny/admin-ui";
import { DiContainerProvider, useContainer, useFeature } from "@webiny/app";
import { useRouter } from "@webiny/app/router.js";
import { ListView } from "@webiny/app-admin/components/ListView/index.js";
import { ReactComponent as NavigationIcon } from "@webiny/icons/account_tree.svg";
import { ReactComponent as SettingsIcon } from "@webiny/icons/settings.svg";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import { Routes } from "~/admin/routes.js";
import { MenuListPresenterFeature } from "../feature.js";
import type { IMenuListPresenter } from "../abstractions.js";
import { MenuListFilters } from "./MenuListFilters.js";
import { MenuListTable } from "./MenuListTable.js";
import { MenuListEmpty } from "./MenuListEmpty.js";
import { DeleteMenuDialog } from "./DeleteMenuDialog.js";
import { DeleteMenuBlockedDialog } from "./DeleteMenuBlockedDialog.js";

const NOT_ALLOWED_TO_CREATE = "You are not allowed to create menus.";
const TRUNCATED = "Showing the first 1,000 menus. Search or filter to find the others.";

interface PresenterProps {
    presenter: IMenuListPresenter;
}

/** "New menu": the Task 20 dialog opens from here; disabled with the reason without `canCreate`. */
const NewMenuButton = observer(({ presenter }: PresenterProps) => {
    const button = (
        <Button
            variant={"primary"}
            text={"New menu"}
            icon={<AddIcon />}
            disabled={!presenter.vm.permissions.canCreate}
        />
    );
    if (presenter.vm.permissions.canCreate) {
        return button;
    }
    return <Tooltip content={NOT_ALLOWED_TO_CREATE} side={"bottom"} trigger={button} />;
});

const HeaderActions = observer(({ presenter }: PresenterProps) => {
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
            <NewMenuButton presenter={presenter} />
        </>
    );
});

const DeleteDialogs = observer(({ presenter }: PresenterProps) => {
    const dialog = presenter.vm.deleteDialog;
    if (!dialog) {
        return null;
    }
    if (dialog.kind === "blocked") {
        return <DeleteMenuBlockedDialog presenter={presenter} dialog={dialog} />;
    }
    const row = presenter.vm.list.rows
        .flatMap(item => [item, ...item.copies])
        .find(item => item.id === dialog.menuId);
    return <DeleteMenuDialog presenter={presenter} dialog={dialog} identifier={row?.slug ?? ""} />;
});

const MenuListViewInner = observer(() => {
    const { presenter } = useFeature(MenuListPresenterFeature);

    useEffect(() => {
        presenter.init();
        return () => presenter.dispose();
    }, [presenter]);

    const { vm } = presenter;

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
                        actions={<HeaderActions presenter={presenter} />}
                    />
                }
                filters={<MenuListFilters languageOptions={vm.languageOptions} />}
                content={
                    <ListView.Content
                        empty={
                            vm.list.emptyWithFilters ? undefined : (
                                <MenuListEmpty newMenu={<NewMenuButton presenter={presenter} />} />
                            )
                        }
                    >
                        {vm.truncated ? (
                            <Alert type={"info"} variant={"subtle"}>
                                {TRUNCATED}
                            </Alert>
                        ) : null}
                        <MenuListTable presenter={presenter} />
                    </ListView.Content>
                }
                bottomBar={
                    <ListView.BottomBar
                        meta={{ itemLabel: { singular: "menu", plural: "menus" } }}
                    />
                }
            />
            <DeleteDialogs presenter={presenter} />
        </>
    );
});

/** The menu list: a fresh presenter per visit, in its own child container. */
export const MenuListView = () => {
    const container = useContainer();

    const scopedContainer = useMemo(() => {
        const child = container.createChildContainer();
        MenuListPresenterFeature.register(child);
        return child;
    }, [container]);

    return (
        <DiContainerProvider container={scopedContainer}>
            <MenuListViewInner />
        </DiContainerProvider>
    );
};
