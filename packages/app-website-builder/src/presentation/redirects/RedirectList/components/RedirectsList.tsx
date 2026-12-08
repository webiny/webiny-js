import React, { useMemo } from "react";
import { useEffect } from "react";
import { useRoute } from "@webiny/app-admin";
import { AdminLayout } from "@webiny/app-admin";
import { DialogsProvider } from "@webiny/app-admin";
import { DiContainerProvider } from "@webiny/app";
import { useContainer } from "@webiny/app";
import { useFeature } from "@webiny/app";
import { RouteParamsSync } from "@webiny/app/presentation/router/components/RouteParamsSync.js";
import { observer } from "mobx-react-lite";
import { FoldersFeature } from "@webiny/app-aco/features/folders/feature.js";
import { FolderTreePresenterFeature } from "@webiny/app-aco/presentation/folderTree/feature.js";
import { ListPresenterFeature } from "@webiny/app-admin/presentation/listPresenter/feature.js";
import { SharedRedirectCacheFeature } from "~/features/redirects/shared/feature.js";
import { ListRedirectsFeature } from "~/features/redirects/listRedirects/feature.js";
import { GetRedirectFeature } from "~/features/redirects/getRedirect/feature.js";
import { CreateRedirectFeature } from "~/features/redirects/createRedirect/feature.js";
import { DeleteRedirectFeature } from "~/features/redirects/deleteRedirect/feature.js";
import { UpdateRedirectFeature } from "~/features/redirects/updateRedirect/feature.js";
import { MoveRedirectFeature } from "~/features/redirects/moveRedirect/feature.js";
import { BulkDeleteRedirectsByIdsFeature } from "~/features/redirects/bulkDeleteRedirectsByIds/feature.js";
import { BulkMoveRedirectsByIdsFeature } from "~/features/redirects/bulkMoveRedirectsByIds/feature.js";
import { BulkDeleteRedirectsFeature } from "~/presentation/redirects/bulkActions/feature.js";
import { BulkMoveRedirectsFeature } from "~/presentation/redirects/bulkActions/feature.js";
import { RedirectListPresenterFeature } from "~/presentation/redirects/RedirectList/feature.js";
import { RedirectListPresenterProvider } from "./RedirectListPresenterProvider.js";
import { WB_REDIRECTS_APP } from "~/constants.js";
import { Routes } from "~/routes.js";
import { RedirectListWithConfig } from "../configs/RedirectListConfig.js";
import { DocumentList } from "./DocumentList.js";

const RedirectsListInner = observer(() => {
    const { presenter } = useFeature(RedirectListPresenterFeature);
    const { route } = useRoute(Routes.Redirects.List);

    useEffect(() => {
        presenter.init({
            initialFolderId: route.params.folderId || "root"
        });
        return () => presenter.dispose();
    }, [presenter]);

    return (
        <DialogsProvider>
            <RedirectListWithConfig>
                <RedirectListPresenterProvider presenter={presenter}>
                    <DocumentList />
                    <RouteParamsSync
                        route={Routes.Redirects.List}
                        fields={fields => [
                            fields.create<string>({
                                param: "folderId",
                                read: () => presenter.vm.folders.currentFolderId ?? undefined,
                                write: value => {
                                    presenter.actions.folders.selectFolder(value ?? null);
                                }
                            }),
                            fields.create<string>({
                                param: "search",
                                read: () => presenter.vm.list.search || undefined,
                                write: value => {
                                    if (value) {
                                        presenter.actions.search.set(value);
                                    } else {
                                        presenter.actions.search.clear();
                                    }
                                }
                            })
                        ]}
                    />
                </RedirectListPresenterProvider>
            </RedirectListWithConfig>
        </DialogsProvider>
    );
});

export const RedirectsList = () => {
    const container = useContainer();

    const scopedContainer = useMemo(() => {
        const child = container.createChildContainer();

        SharedRedirectCacheFeature.register(child);
        FoldersFeature.register(child, { type: WB_REDIRECTS_APP });
        FolderTreePresenterFeature.register(child);
        ListPresenterFeature.register(child);
        ListRedirectsFeature.register(child);
        GetRedirectFeature.register(child);
        CreateRedirectFeature.register(child);
        DeleteRedirectFeature.register(child);
        UpdateRedirectFeature.register(child);
        MoveRedirectFeature.register(child);
        BulkDeleteRedirectsByIdsFeature.register(child);
        BulkMoveRedirectsByIdsFeature.register(child);
        BulkDeleteRedirectsFeature.register(child);
        BulkMoveRedirectsFeature.register(child);
        RedirectListPresenterFeature.register(child);

        return child;
    }, []);

    return (
        <AdminLayout title={"Redirects - Website Builder"}>
            <DiContainerProvider container={scopedContainer}>
                <RedirectsListInner />
            </DiContainerProvider>
        </AdminLayout>
    );
};
