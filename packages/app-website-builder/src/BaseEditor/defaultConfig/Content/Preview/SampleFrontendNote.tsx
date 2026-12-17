import React from "react";
import { Text } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { SampleFrontendPresenter } from "../SampleFrontend/abstractions.js";

interface SampleFrontendNoteProps {
    presenter: SampleFrontendPresenter.Interface;
}

/**
 * Explains what the sample frontend can and can't do, while loading it is on offer.
 */
export const SampleFrontendNote = createReactiveComponent(
    ({ presenter }: SampleFrontendNoteProps) => {
        if (!presenter.vm.canLoad) {
            return null;
        }

        return (
            <Text
                as={"div"}
                size={"sm"}
                className={
                    "absolute bottom-0 left-0 right-0 px-lg py-md-plus text-center text-neutral-strong"
                }
            >
                The sample frontend lets you build pages and see them here in the editor. Viewing or
                previewing them outside the editor needs a frontend of your own, and locally
                uploaded images and content-bound data won&apos;t render in the sample either.
            </Text>
        );
    }
);
