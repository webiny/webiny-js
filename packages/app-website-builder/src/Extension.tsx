import React from "react";
import { AdminConfig, RegisterFeature, useRouter } from "@webiny/app-admin";
import {
    ReactComponent as PagesIcon,
    ReactComponent as PermissionsIcon
} from "@webiny/icons/table_chart.svg";
import { PageEditor } from "~/presentation/pages/PageEditor/PageEditor.js";
import { PagesList } from "~/presentation/pages/PageList/components/PagesList.js";
import { useIntegrationsDialog } from "./modules/integrations/useIntegrationsDialog.js";
import { PagesListConfig } from "~/presentation/pages/PageList/components/PagesListConfig.js";
import { RedirectsList } from "~/presentation/redirects/RedirectList/components/RedirectsList.js";
import { RedirectsListConfig } from "~/presentation/redirects/RedirectList/components/RedirectsListConfig.js";
import { Routes } from "~/routes.js";
import { PagesWidget } from "~/modules/widgets/PagesWidget.js";
import { WB_PERMISSIONS_SCHEMA } from "~/constants.js";
import { WbPermissionsFeature } from "~/features/permissions/feature.js";
import { HasPermission } from "~/presentation/security/HasPermission.js";
import { TranslatePageFeature } from "~/features/pages/translatePage/index.js";
import { DeletePageFeature } from "~/features/pages/deletePage/index.js";
import { MovePageFeature } from "~/features/pages/movePage/index.js";
import { PublishPageFeature } from "~/features/pages/publishPage/index.js";
import { UnpublishPageFeature } from "~/features/pages/unpublishPage/index.js";
import { DuplicatePageFeature } from "~/features/pages/duplicatePage/index.js";
import { CreatePageRevisionFromFeature } from "~/features/pages/createPageRevisionFrom/index.js";
import { UpdatePageFeature } from "~/features/pages/updatePage/index.js";
import { UpdatePageRevisionDescriptionFeature } from "~/features/pages/updatePageRevisionDescription/index.js";
import { CreatePageFeature as CreatePageHeadlessFeature } from "~/features/pages/createPage/index.js";
import { GetPageFeature } from "~/features/pages/getPage/index.js";
import { SaveGlobalComponentFeature } from "~/features/globals/saveGlobalComponent/index.js";
import { ListGlobalComponentsFeature } from "~/features/globals/listGlobalComponents/index.js";
import { GetPageRevisionsFeature } from "~/features/pages/getPageRevisions/index.js";
import { RevisionListFeature } from "~/presentation/pages/RevisionList/feature.js";
import { SharedPageInfrastructureFeature } from "~/features/pages/shared/feature.js";
import { CreatePageConfig } from "./presentation/pages/CreatePage/CreatePageConfig.js";
import { TranslatePageConfig } from "./presentation/pages/TranslatePage/TranslatePageConfig.js";
import { CreatePageFeature } from "~/presentation/pages/CreatePage/feature.js";
import { PageSettingsFeature } from "~/presentation/pages/PageEditor/PageSettings/feature.js";
import { PageGlobalComponentsFeature } from "~/presentation/pages/PageEditor/GlobalComponents/feature.js";
import { PageLayoutFeature } from "~/presentation/pages/PageEditor/PageLayout/feature.js";
import { PageEditorFeature } from "~/presentation/pages/PageEditor/feature.js";
import { InsertElementsFeature } from "~/BaseEditor/defaultConfig/Toolbar/InsertElements/feature.js";
import { ElementSidebarFeature } from "~/BaseEditor/defaultConfig/Sidebar/ElementSidebar/feature.js";
import { SampleFrontendFeature } from "~/BaseEditor/defaultConfig/Content/SampleFrontend/feature.js";
import { LayoutsFeature } from "~/features/layouts/index.js";
import { LayoutsList } from "~/presentation/layouts/LayoutsList/LayoutsList.js";
import { LayoutsListFeature } from "~/presentation/layouts/LayoutsList/feature.js";
import { LayoutEditorFeature } from "~/presentation/layouts/LayoutEditor/feature.js";
import { LayoutGlobalComponentsFeature } from "~/presentation/layouts/LayoutEditor/GlobalComponents/feature.js";
import { LayoutEditor } from "~/presentation/layouts/LayoutEditor/LayoutEditor.js";
import { CreateLayoutDialogFeature } from "~/presentation/layouts/CreateLayout/feature.js";
import { DeletePageRevisionFeature } from "~/features/pages/deletePageRevision/index.js";
import { GetSettingsFeature } from "~/features/settings/getSettings/index.js";
import { GetEcommerceSettingsFeature } from "~/features/ecommerce/settings/getSettings/index.js";
import { UpdateEcommerceSettingsFeature } from "~/features/ecommerce/settings/updateSettings/index.js";

const { Security, Menu, Route, Dashboard } = AdminConfig;

export const Extension = () => {
    const router = useRouter();

    return (
        <>
            <RegisterFeature feature={SharedPageInfrastructureFeature} />
            <RegisterFeature feature={WbPermissionsFeature} />
            <RegisterFeature feature={TranslatePageFeature} />
            <RegisterFeature feature={DeletePageFeature} />
            <RegisterFeature feature={DeletePageRevisionFeature} />
            <RegisterFeature feature={MovePageFeature} />
            <RegisterFeature feature={PublishPageFeature} />
            {/*<AbTesting />*/}
            <RegisterFeature feature={UnpublishPageFeature} />
            <RegisterFeature feature={DuplicatePageFeature} />
            <RegisterFeature feature={CreatePageRevisionFromFeature} />
            <RegisterFeature feature={UpdatePageFeature} />
            <RegisterFeature feature={UpdatePageRevisionDescriptionFeature} />
            <RegisterFeature feature={CreatePageHeadlessFeature} />
            <RegisterFeature feature={GetPageFeature} />
            <RegisterFeature feature={SaveGlobalComponentFeature} />
            <RegisterFeature feature={ListGlobalComponentsFeature} />
            <RegisterFeature feature={GetPageRevisionsFeature} />
            <RegisterFeature feature={RevisionListFeature} />
            <RegisterFeature feature={CreatePageFeature} />
            <RegisterFeature feature={LayoutsFeature} />
            <RegisterFeature feature={LayoutsListFeature} />
            <RegisterFeature feature={CreateLayoutDialogFeature} />
            <RegisterFeature feature={LayoutEditorFeature} />
            <RegisterFeature feature={LayoutGlobalComponentsFeature} />
            <RegisterFeature feature={PageLayoutFeature} />
            <RegisterFeature feature={PageSettingsFeature} />
            <RegisterFeature feature={PageGlobalComponentsFeature} />
            <RegisterFeature feature={PageEditorFeature} />
            <RegisterFeature feature={InsertElementsFeature} />
            <RegisterFeature feature={ElementSidebarFeature} />
            <RegisterFeature feature={SampleFrontendFeature} />
            <RegisterFeature feature={GetSettingsFeature} />
            <RegisterFeature feature={GetEcommerceSettingsFeature} />
            <RegisterFeature feature={UpdateEcommerceSettingsFeature} />
            <AdminConfig>
                <Security.Permissions
                    name="website-builder"
                    title="Website Builder"
                    description="Manage Website Builder permissions."
                    icon={<PermissionsIcon />}
                    schema={WB_PERMISSIONS_SCHEMA}
                />
                <HasPermission any={["page", "redirect"]}>
                    <Menu
                        name="wb"
                        element={
                            <Menu.Item
                                text={"Website Builder"}
                                icon={
                                    <Menu.Link.Icon
                                        label={"Website Builder"}
                                        element={<PagesIcon />}
                                    />
                                }
                            />
                        }
                    />
                </HasPermission>

                <HasPermission entity={"page"}>
                    {/* Breadcrumbs (Website Builder › Pages › folder path) are emitted
                        dynamically from within PagesList. */}
                    <Route route={Routes.Pages.List} element={<PagesList />} />
                    <Route route={Routes.Pages.Editor} element={<PageEditor />} />
                    <Menu
                        name="wb.pages"
                        parent={"wb"}
                        element={
                            <Menu.Link
                                text={"Pages"}
                                to={router.getLink(Routes.Pages.List)}
                                pinnable={true}
                            />
                        }
                    />
                    <Dashboard.Widget
                        name="wb.pages"
                        title="Website Builder"
                        description="Start a new page in one click."
                        group="Website Builder"
                        column={"left"}
                        element={<PagesWidget />}
                        preview={<PagesWidget />}
                    />
                    <Route
                        route={Routes.Layouts.List}
                        element={
                            <>
                                <AdminConfig.Breadcrumb name={"wb"} label={"Website Builder"} />
                                <AdminConfig.Breadcrumb name={"wb.layouts"} label={"Layouts"} />
                                <LayoutsList />
                            </>
                        }
                    />
                    <Route route={Routes.Layouts.Editor} element={<LayoutEditor />} />
                    <Menu
                        name="wb.layouts"
                        parent={"wb"}
                        after={"wb.pages"}
                        element={
                            <Menu.Link
                                text={"Layouts"}
                                to={router.getLink(Routes.Layouts.List)}
                                pinnable={true}
                            />
                        }
                    />
                </HasPermission>

                <HasPermission entity={"redirect"}>
                    <Route
                        route={Routes.Redirects.List}
                        element={
                            <>
                                <AdminConfig.Breadcrumb name={"wb"} label={"Website Builder"} />
                                <AdminConfig.Breadcrumb name={"wb.redirects"} label={"Redirects"} />
                                <RedirectsList />
                            </>
                        }
                    />
                    <Menu
                        name="wb.redirects"
                        parent={"wb"}
                        element={
                            <Menu.Link
                                text={"Redirects"}
                                to={router.getLink(Routes.Redirects.List)}
                                pinnable={true}
                            />
                        }
                    />
                </HasPermission>
                <HasPermission entity={"integrations"}>
                    <Menu name="wb.integrations" parent="wb" element={<IntegrationsMenuItem />} />
                </HasPermission>
            </AdminConfig>
            <PagesListConfig />
            <RedirectsListConfig />
            <CreatePageConfig />
            <TranslatePageConfig />
        </>
    );
};

Extension.displayName = "WbExtension";

const IntegrationsMenuItem = () => {
    const { showIntegrationsDialog } = useIntegrationsDialog();
    return <Menu.Item text={"Integrations"} onClick={showIntegrationsDialog} pinnable={true} />;
};
