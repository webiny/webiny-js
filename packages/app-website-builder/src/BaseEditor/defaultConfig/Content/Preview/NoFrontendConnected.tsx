import React from "react";
import { Button } from "@webiny/admin-ui";
import { EmptyState } from "@webiny/admin-ui";
import { ReactComponent as BookIcon } from "@webiny/icons/menu_book.svg";
import { ReactComponent as RefreshIcon } from "@webiny/icons/refresh.svg";
import { ConfigureFrontendButton } from "@webiny/frontend-settings/exports/admin.js";
import type { PreviewConnectionPresenter } from "@webiny/frontend-settings/exports/admin.js";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { SampleFrontendFeature } from "../SampleFrontend/feature.js";
import { SampleFrontendNote } from "./SampleFrontendNote.js";
import { LoadSampleFrontendButton } from "./LoadSampleFrontendButton.js";

interface NoFrontendConnectedProps {
    message: PreviewConnectionPresenter.Message;
    onRetry: () => void;
}

/**
 * Takes the place of the preview while it has no frontend to talk to. The iframe stays mounted
 * underneath, so a frontend that connects late still clears this on its own. Loading the sample
 * changes the preview domain, and the preview refreshes itself when its domain changes.
 */
export const NoFrontendConnected = createReactiveComponent(
    ({ message, onRetry }: NoFrontendConnectedProps) => {
        const { presenter: sample } = useFeature(SampleFrontendFeature);
        const { docsVariant } = sample.vm;

        return (
            <div
                role={"status"}
                aria-live={"polite"}
                className={
                    "absolute inset-0 z-40 flex items-center justify-center overflow-auto bg-neutral-base"
                }
            >
                <EmptyState
                    type={"layout"}
                    title={message.title}
                    description={
                        <>
                            {message.beforeOrigin}{" "}
                            <span className={"font-semibold"}>{message.origin}</span>
                            {message.afterOrigin}
                        </>
                    }
                    actions={
                        <>
                            <Button
                                asChild
                                variant={docsVariant}
                                size={"md"}
                                icon={<BookIcon />}
                            >
                                <a
                                    href={message.docsUrl}
                                    target={"_blank"}
                                    rel={"noopener noreferrer"}
                                >
                                    Read the instructions
                                </a>
                            </Button>
                            <LoadSampleFrontendButton presenter={sample} />
                            <ConfigureFrontendButton />
                            <Button
                                variant={"ghost"}
                                size={"md"}
                                icon={<RefreshIcon />}
                                text={"Try again"}
                                onClick={onRetry}
                            />
                        </>
                    }
                />
                <SampleFrontendNote presenter={sample} />
            </div>
        );
    }
);
