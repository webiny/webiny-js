import React from "react";
import { FormComponentDescription } from "@webiny/admin-ui";
import { Heading } from "@webiny/admin-ui";

export interface SettingsPageHeaderProps {
    title: string;
    sub: string;
}

// The title and sub line of a Settings > Workflows page, always shown.
export const SettingsPageHeader = ({ title, sub }: SettingsPageHeaderProps) => {
    return (
        <div className="flex flex-col pt-md px-lg pb-md">
            <Heading level={4} as="h1">
                {title}
            </Heading>
            <FormComponentDescription className="mb-0" text={sub} />
        </div>
    );
};
