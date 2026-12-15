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
import { CmsLinkTitleDescription } from "./domain/CmsLinkTitleDescription.js";
import { ListTitleRequirement } from "@webiny/navigation-menus/shared/ListTitleRequirement.js";
import { CmsEntryListTitleDescription } from "./domain/CmsEntryListTitleDescription.js";

const linkTitleRequired = () => false;

const entryTitleDescription = (node: NavigationMenuNode) =>
    CmsLinkTitleDescription.forEntry(node).toText();

const modelTitleDescription = (node: NavigationMenuNode) =>
    CmsLinkTitleDescription.forModel(node).toText();

const entryListTitleDescription = (node: NavigationMenuNode) =>
    CmsEntryListTitleDescription.from(node).toText();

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
                    titleRequired={ListTitleRequirement.for}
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
