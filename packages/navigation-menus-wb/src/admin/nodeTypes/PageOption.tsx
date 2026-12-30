import React from "react";
import { Text } from "@webiny/admin-ui";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { WbPageDescription } from "~/admin/domain/WbPageDescription.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";
import { PageTags } from "./PageTags.js";

export interface PageOptionProps {
    page: WbPageOption;
    languageLabel: NodeDataFormProps["languageLabel"];
}

export const PageOption = ({ page, languageLabel }: PageOptionProps) => {
    return (
        <div className={"flex flex-col"}>
            <div className={"flex items-center gap-sm"}>
                <Text>{page.title}</Text>
                <PageTags page={page} languageLabel={languageLabel} />
            </div>
            <Text size={"sm"}>{WbPageDescription.from(page, languageLabel).toString()}</Text>
        </div>
    );
};
