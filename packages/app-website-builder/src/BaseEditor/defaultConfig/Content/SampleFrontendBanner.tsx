import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { SampleFrontendFeature } from "./SampleFrontend/feature.js";

/**
 * Shown while the preview loads from Webiny's hosted sample frontend, so it's always clear that the
 * page isn't rendering in the user's own frontend, and how to change that. Disconnecting changes the
 * preview domain, and the preview refreshes itself when its domain changes.
 */
export const SampleFrontendBanner = createReactiveComponent(() => {
    const { presenter } = useFeature(SampleFrontendFeature);
    const { isActive, canDisconnect, docsUrl } = presenter.vm;

    if (!isActive) {
        return null;
    }

    return (
        <div data-affects-preview={"height"}>
            <Alert
                type={"info"}
                variant={"subtle"}
                className={"rounded-none border-solid border-b-sm border-neutral-dimmed"}
                actions={
                    <>
                        <Button asChild variant={"tertiary"} size={"sm"}>
                            <a href={docsUrl} target={"_blank"} rel={"noopener noreferrer"}>
                                Learn more
                            </a>
                        </Button>
                        {canDisconnect ? (
                            <Alert.Action
                                text={"Disconnect"}
                                onClick={() => presenter.disconnect()}
                            />
                        ) : null}
                    </>
                }
            >
                You&apos;re on Webiny&apos;s sample frontend — pages render only inside the editor.
            </Alert>
        </div>
    );
});
