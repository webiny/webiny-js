import { createFeature } from "@webiny/feature/api";
import { StorageCopiesSchema } from "~/api/graphql/StorageCopiesSchema.js";
import { CopyTenantTask } from "./CopyTenantTask.js";
import { CopyTenantToStorageUseCase } from "./CopyTenantToStorageUseCase.js";
import { ForgetStorageCopiesOnTenantDeleteHandler } from "./ForgetStorageCopiesOnTenantDeleteHandler.js";
import { ListStorageCopiesUseCase } from "./ListStorageCopiesUseCase.js";
import { MoveTargetChecker } from "./MoveTargetChecker.js";
import { StorageCopiesRepository } from "./StorageCopiesRepository.js";
import { StorageCopyRunner } from "./StorageCopyRunner.js";
import { SwitchTenantStorageUseCase } from "./SwitchTenantStorageUseCase.js";

/* Moves an installed tenant to another storage: a copy in the background, and then a switch. */
export const StorageCopyFeature = createFeature({
    name: "TenantManagerStorageCopy",
    register(container) {
        container.register(StorageCopiesRepository).inSingletonScope();
        container.register(MoveTargetChecker).inSingletonScope();
        container.register(StorageCopyRunner).inSingletonScope();
        container.register(CopyTenantTask);
        container.register(CopyTenantToStorageUseCase);
        container.register(SwitchTenantStorageUseCase);
        container.register(ListStorageCopiesUseCase);
        container.register(ForgetStorageCopiesOnTenantDeleteHandler);
        container.register(StorageCopiesSchema);
    }
});
