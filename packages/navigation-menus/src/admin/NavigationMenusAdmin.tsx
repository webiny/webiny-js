import React from "react";
import { AdminConfig, RegisterFeature } from "@webiny/app-admin/exports/admin.js";
import { ReactComponent as NavigationIcon } from "@webiny/icons/account_tree.svg";
import { NavigationMenuPermissionsFeature } from "./features/NavigationMenuPermissions/index.js";
import { ListMenuSummariesFeature } from "./features/ListMenuSummaries/index.js";
import { DeleteMenuFeature } from "./features/DeleteMenu/index.js";
import { CreateMenuFeature } from "./features/CreateMenu/index.js";
import { CheckMenuSlugFeature } from "./features/CheckMenuSlug/index.js";
import { GetMenuFeature } from "./features/GetMenu/index.js";
import { UpdateMenuFeature } from "./features/UpdateMenu/index.js";
import { PublishMenuFeature } from "./features/PublishMenu/index.js";
import { UnpublishMenuFeature } from "./features/UnpublishMenu/index.js";
import { ListMenuRevisionsFeature } from "./features/ListMenuRevisions/index.js";
import { DeleteMenuRevisionFeature } from "./features/DeleteMenuRevision/index.js";
import { GetMenuBuildStatusFeature } from "./features/GetMenuBuildStatus/index.js";
import { RebuildMenuFeature } from "./features/RebuildMenu/index.js";
import { StopMenuBuildFeature } from "./features/StopMenuBuild/index.js";
import { ListNodeTypesFeature } from "./features/ListNodeTypes/index.js";
import { ListNodeFieldsFeature } from "./features/ListNodeFields/index.js";
import { PreviewListNodesFeature } from "./features/PreviewListNodes/index.js";
import { DescribeNodeTypeFeature } from "./features/DescribeNodeType/index.js";
import { ListFolderOptionsFeature } from "./features/ListFolderOptions/index.js";
import { GetMenuCopiesFeature } from "./features/GetMenuCopies/index.js";
import { CreateMenuCopyFeature } from "./features/CreateMenuCopy/index.js";
import { PreviewMenuCopyFeature } from "./features/PreviewMenuCopy/index.js";
import { ChangeMenuSyncModeFeature } from "./features/ChangeMenuSyncMode/index.js";
import { SyncMenuCopyFeature } from "./features/SyncMenuCopy/index.js";
import { GetMenuSourceChangesFeature } from "./features/GetMenuSourceChanges/index.js";
import { DetachMenuCopyFeature } from "./features/DetachMenuCopy/index.js";
import { DuplicateMenuGroupFeature } from "./features/DuplicateMenuGroup/index.js";
import { RetryMenuGroupDuplicateFeature } from "./features/RetryMenuGroupDuplicate/index.js";
import { ChangeMenuSlugFeature } from "./features/ChangeMenuSlug/index.js";
import { LoadMenuEditorFeature } from "./features/LoadMenuEditor/index.js";
import { MenuBuildMessagesFeature } from "./features/MenuBuildMessages/index.js";
import { LoadNavigationSettingsFeature } from "./features/LoadNavigationSettings/index.js";
import { UpdateNavigationSettingsFeature } from "./features/UpdateNavigationSettings/index.js";
import { GetCodeChangesFeature } from "./features/GetCodeChanges/index.js";
import { RebuildAllMenusFeature } from "./features/RebuildAllMenus/index.js";
import { LoadMenuSettingsFeature } from "./features/LoadMenuSettings/index.js";
import { ListSettingPlaceholdersFeature } from "./features/ListSettingPlaceholders/index.js";
import { PreviewSettingFeature } from "./features/PreviewSetting/index.js";
import { UrlTemplateInputPresenterFeature } from "./presentation/UrlTemplateInput/index.js";
import { MenuListPresenterFeature } from "./presentation/MenuList/index.js";
import { NewMenuPresenterFeature } from "./presentation/NewMenu/index.js";
import { LanguageCopiesPresenterFeature } from "./presentation/LanguageCopies/index.js";
import { DetachCopyPresenterFeature } from "./presentation/Lifecycle/DetachCopy/index.js";
import { DuplicateMenuPresenterFeature } from "./presentation/Lifecycle/DuplicateMenu/index.js";
import { NAVIGATION_MENU_PERMISSIONS_SCHEMA } from "~/admin/permissions.js";
import { CoreNodeTypes } from "./nodeTypes/CoreNodeTypes.js";
import { CoreSettingsFields } from "./settingsFields/CoreSettingsFields.js";
import { NavigationMenusRoutes } from "./NavigationMenusRoutes.js";

const { Security } = AdminConfig;

export const NavigationMenusAdmin = () => {
    return (
        <>
            <RegisterFeature feature={NavigationMenuPermissionsFeature} />
            <RegisterFeature feature={ListMenuSummariesFeature} />
            <RegisterFeature feature={DeleteMenuFeature} />
            <RegisterFeature feature={CreateMenuFeature} />
            <RegisterFeature feature={CheckMenuSlugFeature} />
            <RegisterFeature feature={GetMenuFeature} />
            <RegisterFeature feature={UpdateMenuFeature} />
            <RegisterFeature feature={PublishMenuFeature} />
            <RegisterFeature feature={UnpublishMenuFeature} />
            <RegisterFeature feature={ListMenuRevisionsFeature} />
            <RegisterFeature feature={DeleteMenuRevisionFeature} />
            <RegisterFeature feature={GetMenuBuildStatusFeature} />
            <RegisterFeature feature={RebuildMenuFeature} />
            <RegisterFeature feature={StopMenuBuildFeature} />
            <RegisterFeature feature={ListNodeTypesFeature} />
            <RegisterFeature feature={ListNodeFieldsFeature} />
            <RegisterFeature feature={PreviewListNodesFeature} />
            <RegisterFeature feature={DescribeNodeTypeFeature} />
            <RegisterFeature feature={ListFolderOptionsFeature} />
            <RegisterFeature feature={GetMenuCopiesFeature} />
            <RegisterFeature feature={CreateMenuCopyFeature} />
            <RegisterFeature feature={PreviewMenuCopyFeature} />
            <RegisterFeature feature={ChangeMenuSyncModeFeature} />
            <RegisterFeature feature={SyncMenuCopyFeature} />
            <RegisterFeature feature={GetMenuSourceChangesFeature} />
            <RegisterFeature feature={DetachMenuCopyFeature} />
            <RegisterFeature feature={DuplicateMenuGroupFeature} />
            <RegisterFeature feature={RetryMenuGroupDuplicateFeature} />
            <RegisterFeature feature={ChangeMenuSlugFeature} />
            <RegisterFeature feature={LoadMenuEditorFeature} />
            <RegisterFeature feature={MenuBuildMessagesFeature} />
            <RegisterFeature feature={LoadNavigationSettingsFeature} />
            <RegisterFeature feature={UpdateNavigationSettingsFeature} />
            <RegisterFeature feature={GetCodeChangesFeature} />
            <RegisterFeature feature={RebuildAllMenusFeature} />
            <RegisterFeature feature={LoadMenuSettingsFeature} />
            <RegisterFeature feature={ListSettingPlaceholdersFeature} />
            <RegisterFeature feature={PreviewSettingFeature} />
            <RegisterFeature feature={UrlTemplateInputPresenterFeature} />
            <RegisterFeature feature={MenuListPresenterFeature} />
            <RegisterFeature feature={NewMenuPresenterFeature} />
            <RegisterFeature feature={LanguageCopiesPresenterFeature} />
            <RegisterFeature feature={DetachCopyPresenterFeature} />
            <RegisterFeature feature={DuplicateMenuPresenterFeature} />
            <AdminConfig>
                <Security.Permissions
                    name="navigationMenus"
                    title="Navigation menus"
                    description="Manage navigation menu permissions."
                    icon={<NavigationIcon />}
                    schema={NAVIGATION_MENU_PERMISSIONS_SCHEMA}
                />
            </AdminConfig>
            <CoreNodeTypes />
            <CoreSettingsFields />
            <NavigationMenusRoutes />
        </>
    );
};
