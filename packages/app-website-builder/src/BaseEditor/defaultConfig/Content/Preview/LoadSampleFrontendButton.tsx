import React from "react";
import { Button } from "@webiny/admin-ui";
import { ReactComponent as RocketIcon } from "@webiny/icons/rocket_launch.svg";
import { createReactiveComponent } from "@webiny/app-admin";
import type { SampleFrontendPresenter } from "../SampleFrontend/abstractions.js";

interface LoadSampleFrontendButtonProps {
    presenter: SampleFrontendPresenter.Interface;
}

/**
 * Offers to point the preview at the sample frontend, while loading it is on offer.
 */
export const LoadSampleFrontendButton = createReactiveComponent(
    ({ presenter }: LoadSampleFrontendButtonProps) => {
        if (!presenter.vm.canLoad) {
            return null;
        }

        return (
            <Button
                variant={"primary"}
                size={"md"}
                icon={<RocketIcon />}
                text={"Load sample frontend"}
                onClick={() => presenter.load()}
            />
        );
    }
);
