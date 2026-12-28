import React from "react";
import { RegisterFeature } from "@webiny/app-admin/components/RegisterFeature.js";
import { NavigationMenusConfig } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import type { NavigationMenuNode } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { ReactComponent as PageIcon } from "@webiny/icons/description.svg";
import { ReactComponent as PageListIcon } from "@webiny/icons/dynamic_feed.svg";
import { WbPageForm } from "./nodeTypes/WbPageForm.js";
import { WbPageListForm } from "./nodeTypes/WbPageListForm.js";
import { SearchPagesFeature } from "./features/SearchPages/index.js";
import { GetPagesByEntryIdsFeature } from "./features/GetPagesByEntryIds/index.js";
import { WbPageFormPresenterFeature } from "./presentation/WbPageForm/feature.js";
import { WbPageListFormPresenterFeature } from "./presentation/WbPageListForm/feature.js";
import { WbPageTitleDescription } from "./domain/WbPageTitleDescription.js";
import { ListTitleRequirement } from "@webiny/navigation-menus/shared/ListTitleRequirement.js";
import { WbPageListTitleDescription } from "./domain/WbPageListTitleDescription.js";

const pageTitleRequired = () => false;

const pageTitleDescription = (node: NavigationMenuNode) =>
    WbPageTitleDescription.from(node).toText();

const pageListTitleDescription = (node: NavigationMenuNode) =>
    WbPageListTitleDescription.from(node).toText();

const createPageListData = () => ({ sort: ["publishedOn_DESC"], limit: 10 });

const PAGE_FIELD_LABELS = ["Page"];
const PAGE_LIST_FIELD_LABELS = ["Folder", "Conditions", "Order", "Limit"];

export const NavigationMenusWbAdmin = () => {
    return (
        <>
            <RegisterFeature feature={SearchPagesFeature} />
            <RegisterFeature feature={GetPagesByEntryIdsFeature} />
            <RegisterFeature feature={WbPageFormPresenterFeature} />
            <RegisterFeature feature={WbPageListFormPresenterFeature} />
            <NavigationMenusConfig>
                <NavigationMenusConfig.NodeType
                    type={"wbPage"}
                    icon={<PageIcon />}
                    description={"Pick one page. Uses the page title unless you type one."}
                    form={WbPageForm}
                    pickText={"Pick a page"}
                    titleRequired={pageTitleRequired}
                    titleDescription={pageTitleDescription}
                    titleFallbackTag={"Uses page title"}
                    fieldLabels={PAGE_FIELD_LABELS}
                    linkless={false}
                />
                <NavigationMenusConfig.NodeType
                    type={"wbPageList"}
                    icon={<PageListIcon />}
                    description={"Pages by rule: a folder, conditions, order and limit."}
                    form={WbPageListForm}
                    titleRequired={ListTitleRequirement.for}
                    titleDescription={pageListTitleDescription}
                    defaultData={createPageListData}
                    placementLabel={"Show pages"}
                    itemNoun={"pages"}
                    fieldLabels={PAGE_LIST_FIELD_LABELS}
                    linkless={false}
                />
            </NavigationMenusConfig>
        </>
    );
};
