import React from "react";
import { Fragment } from "react";
import { memo } from "react";
import { useRouter } from "@webiny/app";
import { AdminConfig } from "~/config/AdminConfig.js";
import { AdminLayout } from "~/components/AdminLayout.js";
import { RegisterFeature } from "~/components/RegisterFeature.js";
import { HasPermission } from "~/presentation/security/components/HasPermission.js";
import { AdminUsersPermissionsFeature } from "~/features/adminUsers/permissions/feature.js";
import { GetCurrentUserFeature } from "~/features/adminUsers/account/getCurrentUser/index.js";
import { UpdateCurrentUserFeature } from "~/features/adminUsers/account/updateCurrentUser/index.js";
import { ListUsersFeature } from "~/features/adminUsers/users/listUsers/index.js";
import { GetUserFeature } from "~/features/adminUsers/users/getUser/index.js";
import { CreateUserFeature } from "~/features/adminUsers/users/createUser/index.js";
import { UpdateUserFeature } from "~/features/adminUsers/users/updateUser/index.js";
import { DeleteUserFeature } from "~/features/adminUsers/users/deleteUser/index.js";
import { UserEventsFeature } from "~/features/adminUsers/users/userEvents/index.js";
import { CheckEmailFeature } from "~/features/adminUsers/users/checkEmail/index.js";
import { LinkUserFeature } from "~/features/adminUsers/users/linkUser/index.js";
import { ResetUserMfaFeature } from "~/features/adminUsers/users/resetUserMfa/index.js";
import { AdminUsersCapabilitiesFeature } from "~/features/adminUsers/capabilities/index.js";
import type { AdminUsersCapabilities } from "~/features/adminUsers/capabilities/index.js";
import { UserFormFeature } from "./userForm/feature.js";
import { AvatarUploadFeature } from "./avatarUpload/feature.js";
import { ResetMfaFeature } from "./resetMfa/feature.js";
import { UsersView } from "./views/Users/UsersView.js";
import { UserAccountForm } from "./views/Account/index.js";
import { SecurityPermission } from "./SecurityPermission.js";
import { AccountDetails } from "./userMenu/AccountDetails.js";
import { Routes } from "./routes.js";

const { Route, Menu } = AdminConfig;

/**
 * The Users screen, the Account screen, and the "Admin Users" permission, for identity providers
 * whose users are created and edited in Webiny. Rendered by such a provider's admin extension, which
 * also has to serve the `adminUsers` create, update and delete mutations behind these screens. The
 * password rules come from the build, see `readPasswordPolicyRules`.
 *
 * `capabilities` turns on what only some providers serve: linking an account from another tenant,
 * and resetting a user's MFA.
 */
export interface AdminUsersProps {
    capabilities?: Partial<AdminUsersCapabilities.Interface>;
}

const NO_CAPABILITIES: Partial<AdminUsersCapabilities.Interface> = {};

const AdminUsersComponent = ({ capabilities = NO_CAPABILITIES }: AdminUsersProps) => {
    const { getLink } = useRouter();

    return (
        <Fragment>
            <RegisterFeature feature={AdminUsersPermissionsFeature} />
            <RegisterFeature feature={GetCurrentUserFeature} />
            <RegisterFeature feature={UpdateCurrentUserFeature} />
            <RegisterFeature feature={ListUsersFeature} />
            <RegisterFeature feature={GetUserFeature} />
            <RegisterFeature feature={CreateUserFeature} />
            <RegisterFeature feature={UpdateUserFeature} />
            <RegisterFeature feature={DeleteUserFeature} />
            <RegisterFeature feature={UserEventsFeature} />
            <RegisterFeature feature={AdminUsersCapabilitiesFeature} options={capabilities} />
            <RegisterFeature feature={CheckEmailFeature} />
            <RegisterFeature feature={LinkUserFeature} />
            <RegisterFeature feature={ResetUserMfaFeature} />
            <RegisterFeature feature={UserFormFeature} />
            <RegisterFeature feature={AvatarUploadFeature} />
            <RegisterFeature feature={ResetMfaFeature} />
            <SecurityPermission />
            <AdminConfig>
                <HasPermission name={"adminUsers.user"}>
                    <Route
                        route={Routes.Users.List}
                        element={
                            <AdminLayout title={"Admin Users"}>
                                <AdminConfig.Breadcrumb name={"users"} label={"Users"} />
                                <UsersView />
                            </AdminLayout>
                        }
                    />

                    <Menu
                        name={"security.adminUsers"}
                        parent={"settings.security"}
                        before={"$first"}
                        element={
                            <Menu.Link
                                text={"Users"}
                                to={getLink(Routes.Users.List)}
                                pinnable={true}
                            />
                        }
                    />
                </HasPermission>

                {/* Not behind `adminUsers.user`: every user can change their own details, and the
                    menu item below links here for everyone. */}
                <Route
                    route={Routes.Users.Account}
                    element={
                        <AdminLayout title={"User Account"}>
                            <AdminConfig.Breadcrumb name={"account"} label={"Account"} />
                            <UserAccountForm />
                        </AdminLayout>
                    }
                />

                <Menu.User
                    name={"accountSettings"}
                    after={"userInfo"}
                    element={<AccountDetails accountRoute={getLink(Routes.Users.Account)} />}
                />
            </AdminConfig>
        </Fragment>
    );
};

export const AdminUsers = memo(AdminUsersComponent);
