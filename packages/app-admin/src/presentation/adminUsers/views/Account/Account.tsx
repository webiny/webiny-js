import React, { useEffect, useState } from "react";
import omit from "lodash/omit.js";
import { useFeature } from "@webiny/app";
import { i18n } from "@webiny/app/i18n/index.js";
import { Form } from "@webiny/form";
import { validation } from "@webiny/validation";
import { AvatarImage } from "../../components/AvatarImage/index.js";
import { GetCurrentUserFeature } from "~/features/adminUsers/account/getCurrentUser/index.js";
import { UpdateCurrentUserFeature } from "~/features/adminUsers/account/updateCurrentUser/index.js";

import {
    SimpleForm,
    SimpleFormHeader,
    SimpleFormFooter,
    SimpleFormContent
} from "~/components/SimpleForm/index.js";
import { useIdentity } from "~/presentation/security/hooks/useIdentity.js";
import { CenteredView } from "~/base/ui/CenteredView.js";
import { PasswordPolicyFeature } from "~/features/adminUsers/passwordPolicy/index.js";
import { AvatarUploadFeature } from "~/presentation/adminUsers/avatarUpload/feature.js";
import { createReactiveComponent } from "~/presentation/createReactiveComponent.js";
import { Alert, Button, Grid, Input, OverlayLoader, useToast } from "@webiny/admin-ui";

const t = i18n.ns("app-security-admin-users/account-form");

interface UserAccountFormData {
    id?: boolean;
    firstName: string;
    lastName: string;
    email: string;
    password?: string;
    external?: boolean;
    avatar: {
        src?: string;
    };
}

export const UserAccountForm = createReactiveComponent(() => {
    const [isSaving, setSaving] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [user, setUser] = useState<Record<string, any>>({});
    const toast = useToast();
    const { identity } = useIdentity();
    const { passwordPolicy } = useFeature(PasswordPolicyFeature);
    const { useCase: getCurrentUser } = useFeature(GetCurrentUserFeature);
    const { useCase: updateCurrentUser } = useFeature(UpdateCurrentUserFeature);
    const { presenter: avatarUpload } = useFeature(AvatarUploadFeature);

    useEffect(() => {
        void getCurrentUser.execute().then(result => {
            if (result.isOk()) {
                setUser(result.value);
                setIsLoading(false);
            }
        });
    }, []);

    const isFormLoading = isSaving || isLoading;
    const loaderMessage = isSaving ? "Saving account..." : "Loading account...";

    const isExternal = user?.external === true;

    const onSubmit = async (formData: UserAccountFormData) => {
        setSaving(true);

        const result = await updateCurrentUser.execute(omit(formData, ["id", "external"]));
        setSaving(false);

        if (result.isFail()) {
            toast.showWarningToast({
                title: "Error updating user account",
                description: result.error.message,
                duration: Infinity
            });
            return;
        }

        // The API makes an uploaded avatar permanent on save, so the saved user has its real URL.
        const savedUser = result.value;
        setUser(savedUser);
        identity.update({
            displayName: `${savedUser.firstName} ${savedUser.lastName}`,
            profile: {
                ...(identity.profile || {}),
                firstName: savedUser.firstName,
                lastName: savedUser.lastName,
                avatar: savedUser.avatar
            }
        });

        toast.showSuccessToast({ title: "Account updated successfully!" });
    };

    return (
        <CenteredView maxWidth={600}>
            <Form<UserAccountFormData> data={user} onSubmit={onSubmit}>
                {({ data, form, Bind }) => (
                    <SimpleForm>
                        {isFormLoading && <OverlayLoader text={loaderMessage} />}
                        <SimpleFormHeader title={"Account"} />
                        <SimpleFormContent>
                            {isExternal && (
                                <Grid>
                                    <Grid.Column span={12}>
                                        <Alert type={"info"} title={"External User"}>
                                            This user is an external user and cannot be edited.
                                        </Alert>
                                    </Grid.Column>
                                </Grid>
                            )}
                            <Grid>
                                <Grid.Column span={12} data-testid={"avatar"}>
                                    <Bind name="avatar">
                                        <AvatarImage round disabled={isExternal} />
                                    </Bind>
                                </Grid.Column>
                                <Grid.Column span={12}>
                                    <Bind
                                        name="firstName"
                                        validators={validation.create("required")}
                                    >
                                        <Input
                                            label={t`First Name`}
                                            disabled={isExternal}
                                            data-testid="account.firstname"
                                        />
                                    </Bind>
                                </Grid.Column>
                                <Grid.Column span={12}>
                                    {" "}
                                    <Bind
                                        name="lastName"
                                        validators={validation.create("required")}
                                    >
                                        <Input
                                            label={t`Last Name`}
                                            disabled={isExternal}
                                            data-testid="account.lastname"
                                        />
                                    </Bind>
                                </Grid.Column>
                                <Grid.Column span={12}>
                                    <Bind
                                        name="email"
                                        validators={validation.create("required,email")}
                                    >
                                        <Input
                                            value={data.email}
                                            label={t`Email`}
                                            disabled={true}
                                            data-testid="account.email"
                                            description={
                                                "Email is your unique identifier used to login. It can't be changed!"
                                            }
                                        />
                                    </Bind>
                                </Grid.Column>
                                <Grid.Column span={12}>
                                    <Bind
                                        name="password"
                                        validators={value => passwordPolicy.validate(value)}
                                    >
                                        <Input
                                            autoComplete="off"
                                            disabled={data.external}
                                            description={
                                                data.id && "Type a new password to reset it."
                                            }
                                            type="password"
                                            label={"Password"}
                                            data-testid="account.password"
                                        />
                                    </Bind>
                                </Grid.Column>
                            </Grid>
                        </SimpleFormContent>
                        <SimpleFormFooter data-testid={"form-footer"}>
                            <Button
                                disabled={isExternal || avatarUpload.vm.uploading}
                                data-testid="account.updatebutton"
                                onClick={form.submit}
                            >{t`Update account`}</Button>
                        </SimpleFormFooter>
                    </SimpleForm>
                )}
            </Form>
        </CenteredView>
    );
});
