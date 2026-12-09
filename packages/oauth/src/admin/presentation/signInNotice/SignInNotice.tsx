import React, { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { Alert, Text } from "@webiny/admin-ui";
import { createReactiveComponent, Logo, useIsInLoginScreen } from "@webiny/app-admin";
import { SignInNoticePresenterFeature } from "./feature.js";

const SignInNotice = createReactiveComponent(function SignInNotice() {
    const { presenter } = useFeature(SignInNoticePresenterFeature);

    useEffect(() => {
        presenter.init();
    }, []);

    const { notice } = presenter.vm;
    if (!notice) {
        return null;
    }

    return (
        <div className={"w-[480px] max-w-[calc(100vw-2rem)] mt-lg"}>
            <Alert type={"info"} data-testid={"oauth-sign-in-notice"}>
                {/* One element, so the Alert doesn't run it through its markdown compiler. */}
                <>
                    <Text as={"div"} size={"md"} className={"font-semibold"}>
                        {notice.title}
                    </Text>
                    <Text as={"div"} size={"sm"}>
                        {notice.description}
                    </Text>
                    {notice.note ? (
                        <Text as={"div"} size={"sm"} className={"mt-xs"}>
                            {notice.note}
                        </Text>
                    ) : null}
                </>
            </Alert>
        </div>
    );
});

/**
 * Every IdP's sign-in screen (self-hosted, Cognito, Okta, Auth0) shows Admin's logo above its
 * form. Under that logo, and only on the sign-in screen, this says the person is signing in to
 * answer an app's or a device's request. No IdP package has to know about it.
 */
export const SignInNoticeUnderLogo = Logo.createDecorator(Original => {
    return function LogoWithSignInNotice() {
        const isInLoginScreen = useIsInLoginScreen();
        if (!isInLoginScreen) {
            return <Original />;
        }

        return (
            <div className={"flex flex-col items-center"}>
                <Original />
                <SignInNotice />
            </div>
        );
    };
});
