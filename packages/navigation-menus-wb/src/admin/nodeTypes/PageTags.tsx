import React from "react";
import { Tag } from "@webiny/admin-ui";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";

export interface PageTagsProps {
    page: WbPageOption;
    languageLabel: NodeDataFormProps["languageLabel"];
}

/** "Draft" for a page without a published revision; the page's language when not the menu's. */
export const PageTags = ({ page, languageLabel }: PageTagsProps) => {
    const mismatchedLanguage = page.languageMismatch ? languageLabel(page.language) : null;

    let draftTag: React.ReactNode = null;
    if (page.isDraft) {
        draftTag = <Tag content={"Draft"} variant={"neutral-muted"} />;
    }
    let languageTag: React.ReactNode = null;
    if (mismatchedLanguage) {
        languageTag = <Tag content={mismatchedLanguage} variant={"warning-light"} />;
    }

    return (
        <>
            {draftTag}
            {languageTag}
        </>
    );
};
