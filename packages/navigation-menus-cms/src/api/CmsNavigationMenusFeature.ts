import { createFeature } from "@webiny/feature/api";
import { ListNavigationModelsFeature } from "./features/ListNavigationModels/feature.js";
import { ListPublishedCmsEntriesFeature } from "./features/ListPublishedCmsEntries/feature.js";
import { GetPreviewCmsEntryFeature } from "./features/GetPreviewCmsEntry/feature.js";
import { GetNavigationModelFeature } from "./features/GetNavigationModel/feature.js";
import { ListPublishedCmsEntriesByIdsFeature } from "./features/ListPublishedCmsEntriesByIds/feature.js";
import { CmsEntryNodeType } from "./nodeTypes/CmsEntryNodeType.js";
import { CmsEntryListNodeType } from "./nodeTypes/CmsEntryListNodeType.js";
import { CmsModelNodeType } from "./nodeTypes/CmsModelNodeType.js";
import { EntryUrlTemplateSettingsField } from "./settingsFields/EntryUrlTemplateSettingsField.js";
import { ModelUrlTemplateSettingsField } from "./settingsFields/ModelUrlTemplateSettingsField.js";
import { ModelEntryUrlTemplateSettingsField } from "./settingsFields/ModelEntryUrlTemplateSettingsField.js";
import { ModelModelUrlTemplateSettingsField } from "./settingsFields/ModelModelUrlTemplateSettingsField.js";
import { EntryEventsFeature } from "./features/EntryEvents/feature.js";
import { ModelEventsFeature } from "./features/ModelEvents/feature.js";

export const CmsNavigationMenusFeature = createFeature({
    name: "NavigationMenusCms/Feature",
    register(container) {
        ListNavigationModelsFeature.register(container);
        ListPublishedCmsEntriesByIdsFeature.register(container);
        ListPublishedCmsEntriesFeature.register(container);
        GetPreviewCmsEntryFeature.register(container);
        GetNavigationModelFeature.register(container);
        container.register(CmsEntryNodeType);
        container.register(CmsModelNodeType);
        container.register(CmsEntryListNodeType);
        container.register(EntryUrlTemplateSettingsField);
        container.register(ModelUrlTemplateSettingsField);
        container.register(ModelEntryUrlTemplateSettingsField);
        container.register(ModelModelUrlTemplateSettingsField);
        EntryEventsFeature.register(container);
        ModelEventsFeature.register(container);
    }
});
