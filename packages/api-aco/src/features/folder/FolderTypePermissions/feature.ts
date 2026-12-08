import { createFeature } from "@webiny/feature/api";
import { FolderTypeAccess } from "./FolderTypeAccess.js";
import { ListFoldersWithTypePermissions } from "./decorators.js";
import { GetFolderWithTypePermissions } from "./decorators.js";
import { GetFolderHierarchyWithTypePermissions } from "./decorators.js";
import { CreateFolderWithTypePermissions } from "./decorators.js";
import { UpdateFolderWithTypePermissions } from "./decorators.js";
import { DeleteFolderWithTypePermissions } from "./decorators.js";

export const FolderTypePermissionsFeature = createFeature({
    name: "Aco/FolderTypePermissions",
    register(container) {
        container.register(FolderTypeAccess);
        container.registerDecorator(ListFoldersWithTypePermissions);
        container.registerDecorator(GetFolderWithTypePermissions);
        container.registerDecorator(GetFolderHierarchyWithTypePermissions);
        container.registerDecorator(CreateFolderWithTypePermissions);
        container.registerDecorator(UpdateFolderWithTypePermissions);
        container.registerDecorator(DeleteFolderWithTypePermissions);
    }
});
