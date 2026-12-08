import { useCallback } from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { useState } from "react";
import isEmpty from "lodash/isEmpty.js";
import { reaction } from "mobx";
import omit from "lodash/omit.js";
import { useFeature } from "@webiny/app";
import { useRoute } from "@webiny/app";
import { useRouter } from "@webiny/app";
import { GetUserFeature } from "~/features/adminUsers/users/getUser/index.js";
import type { IGetUserGatewayResult } from "~/features/adminUsers/users/getUser/abstractions/GetUserGateway.js";
import { UpdateUserFeature } from "~/features/adminUsers/users/updateUser/index.js";
import { UserEventsFeature } from "~/features/adminUsers/users/userEvents/index.js";
import { UserFormFeature } from "~/presentation/adminUsers/userForm/feature.js";
import { Routes } from "~/presentation/adminUsers/routes.js";
import { useToast } from "@webiny/admin-ui";

interface SubmitUserCallableParams {
    id?: string;
    firstName: string;
    lastName: string;
    email: string;
    password?: string;
    avatar: {
        src?: string;
    };
    external?: boolean;
}

interface SubmitUserCallable {
    (data: SubmitUserCallableParams): Promise<void>;
}

export function useUserForm() {
    const { goToRoute } = useRouter();
    const { route } = useRoute(Routes.Users.List);
    const toast = useToast();

    const { useCase: getUser } = useFeature(GetUserFeature);
    const { useCase: updateUser } = useFeature(UpdateUserFeature);
    const { revision } = useFeature(UserEventsFeature);
    const { presenter: newUserForm } = useFeature(UserFormFeature);

    const id = route.params.id;
    const newUser = route.params.new === true;

    const [user, setUser] = useState<IGetUserGatewayResult | undefined>(undefined);
    const [userLoading, setUserLoading] = useState(false);
    const [mutationLoading, setMutationLoading] = useState(false);

    // Only the newest read may set the user. A read still running when another user is opened, or
    // when a newer read of the same user starts, would otherwise show data that is no longer current.
    const lastRead = useRef(0);

    useEffect(() => {
        if (newUser) {
            newUserForm.reset();
        }
    }, [newUser]);

    const showLoadError = (error: Error) => {
        goToRoute(Routes.Users.List);
        toast.showWarningToast({
            title: "Error loading user profile",
            description: error.message,
            duration: Infinity
        });
        setUserLoading(false);
    };

    useEffect(() => {
        const read = ++lastRead.current;
        // Drop the previous user, so "New" and a newly selected user don't show its data.
        setUser(undefined);
        if (!id) {
            setUserLoading(false);
            return;
        }
        setUserLoading(true);
        getUser
            .execute({ id })
            .then(data => {
                if (read !== lastRead.current) {
                    return;
                }
                setUser(data);
                setUserLoading(false);
            })
            .catch(error => {
                if (read !== lastRead.current) {
                    return;
                }
                showLoadError(error);
            });
    }, [id]);

    // The open user changed on the server, by the assistant or in another tab. Show what is stored
    // now. A failed read of a user already on screen is ignored: the user was most likely deleted,
    // and the list drops it. If the first read was still running, this read replaced it, so its
    // failure is handled like a failed first read.
    useEffect(() => {
        if (!id) {
            return;
        }
        return reaction(
            () => revision.user(id),
            () => {
                const read = ++lastRead.current;
                getUser
                    .execute({ id })
                    .then(data => {
                        if (read !== lastRead.current) {
                            return;
                        }
                        setUser(data);
                        setUserLoading(false);
                    })
                    .catch(error => {
                        if (read !== lastRead.current || !userLoading) {
                            return;
                        }
                        showLoadError(error);
                    });
            }
        );
    }, [id, revision, userLoading]);

    const loading = userLoading || mutationLoading || newUserForm.vm.saving;

    const onSubmit = useCallback<SubmitUserCallable>(
        async data => {
            if (newUser) {
                const result = await newUserForm.submit(data);
                if (result.type === "created" || result.type === "linked") {
                    goToRoute(Routes.Users.List, { id: result.user.id });
                    toast.showSuccessToast({
                        title:
                            result.type === "linked"
                                ? "User linked to this tenant."
                                : "User saved successfully."
                    });
                } else if (result.type === "failed") {
                    toast.showWarningToast({
                        title: "Error creating user",
                        description: result.message,
                        duration: Infinity
                    });
                }
                // `linkRequired`: the form now shows the link alert instead.
                return;
            }

            setMutationLoading(true);

            try {
                const { id: userId, ...rest } = data;
                await updateUser.execute({
                    id: userId as string,
                    data: omit(rest, ["external"])
                });

                toast.showSuccessToast({
                    title: "User saved successfully."
                });
            } catch (error) {
                const message = error instanceof Error ? error.message : "Unknown error";
                toast.showWarningToast({
                    title: "Error updating user profile",
                    description: message,
                    duration: Infinity
                });
            } finally {
                setMutationLoading(false);
            }
        },
        [id, newUser]
    );

    const showEmptyView = !newUser && !userLoading && isEmpty(user);

    return {
        id,
        loading,
        user,
        onSubmit,
        isNewUser: newUser,
        newUserForm,
        fullName: `${user?.firstName || ""} ${user?.lastName || ""}`.trim(),
        showEmptyView,
        createUser() {
            goToRoute(Routes.Users.List, { new: true });
        },
        cancelEditing() {
            goToRoute(Routes.Users.List);
        }
    };
}
