import { createFeature } from "@webiny/feature/api";
import { NavigationMenuPermissionsFeature } from "./features/NavigationMenuPermissions/feature.js";
import { NodeTypeRegistryFeature } from "./features/NodeTypeRegistry/feature.js";
import { NodeFieldsFeature } from "./features/NodeFields/feature.js";
import { MenuTreeValidatorFeature } from "./features/MenuTreeValidator/feature.js";
import { MenuGroupsFeature } from "./features/MenuGroups/feature.js";
import { MenuSettingsRecordsFeature } from "./features/MenuSettingsRecords/feature.js";
import { CreateMenuFeature } from "./features/CreateMenu/feature.js";
import { GetMenuFeature } from "./features/GetMenu/feature.js";
import { StaleMenuGuardFeature } from "./features/StaleMenuGuard/feature.js";
import { UpdateMenuFeature } from "./features/UpdateMenu/feature.js";
import { PublishMenuFeature } from "./features/PublishMenu/feature.js";
import { UnpublishMenuFeature } from "./features/UnpublishMenu/feature.js";
import { ListMenusFeature } from "./features/ListMenus/feature.js";
import { ListMenuRevisionsFeature } from "./features/ListMenuRevisions/feature.js";
import { DeleteMenuFeature } from "./features/DeleteMenu/feature.js";
import { DeleteMenuRevisionFeature } from "./features/DeleteMenuRevision/feature.js";
import { ChangeMenuSlugFeature } from "./features/ChangeMenuSlug/feature.js";
import { MenuGroupSlugLockFeature } from "./features/MenuGroupSlugLock/feature.js";
import { NavigationMenuModel } from "./models/NavigationMenuModel.js";
import { NavigationMenuGroupModel } from "./models/NavigationMenuGroupModel.js";
import { NavigationMenuSettingsModel } from "./models/NavigationMenuSettingsModel.js";
import { NavigationMenuTransformersFeature } from "./features/Transformers/feature.js";
import { NavigationMenuSchema } from "./graphql/NavigationMenuSchema.js";
import { NavigationNodeTypesSchema } from "./graphql/NavigationNodeTypesSchema.js";
import { GroupNodeType } from "./nodeTypes/GroupNodeType.js";
import { ExternalNodeType } from "./nodeTypes/ExternalNodeType.js";

export const NavigationMenusFeature = createFeature({
    name: "NavigationMenus",
    register(container) {
        NavigationMenuPermissionsFeature.register(container);
        container.register(NavigationMenuModel);
        container.register(NavigationMenuGroupModel);
        container.register(NavigationMenuSettingsModel);
        NavigationMenuTransformersFeature.register(container);
        container.register(GroupNodeType);
        container.register(ExternalNodeType);
        NodeTypeRegistryFeature.register(container);
        NodeFieldsFeature.register(container);
        MenuTreeValidatorFeature.register(container);
        MenuGroupsFeature.register(container);
        MenuSettingsRecordsFeature.register(container);
        CreateMenuFeature.register(container);
        GetMenuFeature.register(container);
        StaleMenuGuardFeature.register(container);
        UpdateMenuFeature.register(container);
        PublishMenuFeature.register(container);
        UnpublishMenuFeature.register(container);
        ListMenusFeature.register(container);
        ListMenuRevisionsFeature.register(container);
        DeleteMenuFeature.register(container);
        DeleteMenuRevisionFeature.register(container);
        MenuGroupSlugLockFeature.register(container);
        ChangeMenuSlugFeature.register(container);
        container.register(NavigationMenuSchema);
        container.register(NavigationNodeTypesSchema);
    }
});
