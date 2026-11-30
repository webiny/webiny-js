import React from "react";
import { FormComponentDescription } from "@webiny/admin-ui";
import { Heading } from "@webiny/admin-ui";
import { FORCE_PUBLISH_PAGE_SUB } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_PAGE_TITLE } from "../forcePublishCopy.js";

// The page title and sub line, always shown.
export const ForcePublishHeader = () => {
    return (
        <div className="flex flex-col pt-md px-lg pb-md">
            <Heading level={4} as="h1">
                {FORCE_PUBLISH_PAGE_TITLE}
            </Heading>
            <FormComponentDescription className="mb-0" text={FORCE_PUBLISH_PAGE_SUB} />
        </div>
    );
};
