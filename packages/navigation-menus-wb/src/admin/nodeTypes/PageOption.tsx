import React from "react";
import { Text } from "@webiny/admin-ui";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";
import { PageTags } from "./PageTags.js";

export interface PageOptionProps {
    page: WbPageOption;
    languageLabel: NodeDataFormProps["languageLabel"];
}

/** "<path> · <language name>", the language left out when the page has none. */
const pageDescription = (
    page: WbPageOption,
    languageLabel: NodeDataFormProps["languageLabel"]
): string => {
    return page.language ? `${page.path} · ${languageLabel(page.language)}` : page.path;
};

export const PageOption = ({ page, languageLabel }: PageOptionProps) => {
    return (
        <div className={"flex flex-col"}>
            <div className={"flex items-center gap-sm"}>
                <Text>{page.title}</Text>
                <PageTags page={page} languageLabel={languageLabel} />
            </div>
            <Text size={"sm"}>{pageDescription(page, languageLabel)}</Text>
        </div>
    );
};
