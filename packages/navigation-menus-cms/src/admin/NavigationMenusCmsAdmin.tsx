import React from "react";
import { RegisterFeature } from "@webiny/app-admin/components/RegisterFeature.js";
import { NavigationMenusConfig } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import type { NavigationMenuNode } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { ReactComponent as EntryIcon } from "@webiny/icons/article.svg";
import { ReactComponent as ModelIcon } from "@webiny/icons/table_chart.svg";
import { ReactComponent as EntryListIcon } from "@webiny/icons/dynamic_feed.svg";
import { CmsEntryForm } from "./nodeTypes/CmsEntryForm.js";
import { CmsModelForm } from "./nodeTypes/CmsModelForm.js";
import { CmsEntryListForm } from "./nodeTypes/CmsEntryListForm.js";
import { CmsEntryListLeadForm } from "./nodeTypes/CmsEntryListLeadForm.js";
import { ModelOptionsPresenterFeature } from "./presentation/ModelOptions/feature.js";
import { SearchEntriesFeature } from "./features/SearchEntries/index.js";
import { GetEntriesByIdsFeature } from "./features/GetEntriesByIds/index.js";
import { CmsEntryFormPresenterFeature } from "./presentation/CmsEntryForm/feature.js";
import { CmsEntryListFormPresenterFeature } from "./presentation/CmsEntryListForm/feature.js";
import { CmsModelSegmentsFeature } from "./settings/CmsModelSegmentsFeature.js";
import { CmsSettingsFields } from "./settings/CmsSettingsFields.js";

const linkTitleRequired = () => false;

const entryTitleDescription = (node: NavigationMenuNode) => {
    if (node.title) {
        return undefined;
    }
    return "Empty, so it shows the entry's title. Type to use a different one in this menu.";
};

const modelTitleDescription = (node: NavigationMenuNode) => {
    if (node.title) {
        return undefined;
    }
    return "Empty, so it shows the model's name. Type to use a different one in this menu.";
};

const entryListTitleRequired = (node: NavigationMenuNode) => node.expandPlacement !== "inline";

const entryListTitleDescription = (node: NavigationMenuNode) => {
    if (node.expandPlacement === "inline") {
        return undefined;
    }
    return "Shown only when entries appear as children.";
};

const createEntryListData = () => ({ sort: ["firstPublishedOn_DESC"], limit: 10 });

const ENTRY_FIELD_LABELS = ["Model", "Entry"];
const MODEL_FIELD_LABELS = ["Model"];
const ENTRY_LIST_FIELD_LABELS = ["Model", "Filter", "Sort by", "Order", "Limit"];

export const NavigationMenusCmsAdmin = () => {
    return (
        <>
            <RegisterFeature feature={ModelOptionsPresenterFeature} />
            <RegisterFeature feature={SearchEntriesFeature} />
            <RegisterFeature feature={GetEntriesByIdsFeature} />
            <RegisterFeature feature={CmsEntryFormPresenterFeature} />
            <RegisterFeature feature={CmsEntryListFormPresenterFeature} />
            <RegisterFeature feature={CmsModelSegmentsFeature} />
            <CmsSettingsFields />
            <NavigationMenusConfig>
                <NavigationMenusConfig.NodeType
                    type={"cmsEntry"}
                    icon={<EntryIcon />}
                    description={"Pick a model, then one entry."}
                    form={CmsEntryForm}
                    pickText={"Pick an entry"}
                    titleRequired={linkTitleRequired}
                    titleDescription={entryTitleDescription}
                    titleFallbackTag={"Uses entry title"}
                    fieldLabels={ENTRY_FIELD_LABELS}
                    linkless={false}
                />
                <NavigationMenusConfig.NodeType
                    type={"cmsModel"}
                    icon={<ModelIcon />}
                    description={"Links to the model's landing page."}
                    form={CmsModelForm}
                    titleRequired={linkTitleRequired}
                    titleDescription={modelTitleDescription}
                    titleFallbackTag={"Uses model name"}
                    fieldLabels={MODEL_FIELD_LABELS}
                    linkless={false}
                />
                <NavigationMenusConfig.NodeType
                    type={"cmsEntryList"}
                    icon={<EntryListIcon />}
                    description={"Entries of a model by query: conditions, order and limit."}
                    form={CmsEntryListForm}
                    leadForm={CmsEntryListLeadForm}
                    titleRequired={entryListTitleRequired}
                    titleDescription={entryListTitleDescription}
                    defaultData={createEntryListData}
                    placementLabel={"Show entries"}
                    itemNoun={"entries"}
                    fieldLabels={ENTRY_LIST_FIELD_LABELS}
                    linkless={false}
                />
            </NavigationMenusConfig>
        </>
    );
};
