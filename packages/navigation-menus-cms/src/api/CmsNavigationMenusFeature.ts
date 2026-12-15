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
import { OnEntryPublishedHandler } from "./handlers/OnEntryPublishedHandler.js";
import { OnEntryUnpublishedHandler } from "./handlers/OnEntryUnpublishedHandler.js";
import { OnEntryRepublishedHandler } from "./handlers/OnEntryRepublishedHandler.js";
import { OnEntryDeletedHandler } from "./handlers/OnEntryDeletedHandler.js";
import { OnEntriesDeletedHandler } from "./handlers/OnEntriesDeletedHandler.js";
import { OnEntryRestoredHandler } from "./handlers/OnEntryRestoredHandler.js";
import { OnEntryRevisionDeletedHandler } from "./handlers/OnEntryRevisionDeletedHandler.js";
import { OnEntryMovedHandler } from "./handlers/OnEntryMovedHandler.js";
import { OnModelCreatedHandler } from "./handlers/OnModelCreatedHandler.js";
import { OnModelCreatedFromHandler } from "./handlers/OnModelCreatedFromHandler.js";
import { OnModelUpdatedHandler } from "./handlers/OnModelUpdatedHandler.js";
import { OnModelDeletedHandler } from "./handlers/OnModelDeletedHandler.js";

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
        container.register(OnEntryPublishedHandler);
        container.register(OnEntryUnpublishedHandler);
        container.register(OnEntryRepublishedHandler);
        container.register(OnEntryDeletedHandler);
        container.register(OnEntriesDeletedHandler);
        container.register(OnEntryRestoredHandler);
        container.register(OnEntryRevisionDeletedHandler);
        container.register(OnEntryMovedHandler);
        container.register(OnModelCreatedHandler);
        container.register(OnModelCreatedFromHandler);
        container.register(OnModelUpdatedHandler);
        container.register(OnModelDeletedHandler);
    }
});
