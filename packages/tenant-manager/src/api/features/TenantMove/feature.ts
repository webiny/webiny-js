import { createFeature } from "@webiny/feature/api";
import { TenantMovesSchema } from "~/api/graphql/TenantMovesSchema.js";
import { CancelTenantMoveUseCase } from "./CancelTenantMoveUseCase.js";
import { ForgetTenantMovesOnTenantDeleteHandler } from "./ForgetTenantMovesOnTenantDeleteHandler.js";
import { GetTenantMoveUseCase } from "./GetTenantMoveUseCase.js";
import { ListTenantMovesUseCase } from "./ListTenantMovesUseCase.js";
import { MoveTargetChecker } from "./MoveTargetChecker.js";
import { MoveTenantTask } from "./MoveTenantTask.js";
import { MoveTenantToStorageUseCase } from "./MoveTenantToStorageUseCase.js";
import { RetryTenantMoveUseCase } from "./RetryTenantMoveUseCase.js";
import { TenantCatchingUp } from "./TenantCatchingUp.js";
import { TenantCopying } from "./TenantCopying.js";
import { TenantMoveMessages } from "./TenantMoveMessages.js";
import { TenantMoveRunner } from "./TenantMoveRunner.js";
import { TenantMovesRepository } from "./TenantMovesRepository.js";
import { TenantMoveTaskStarter } from "./TenantMoveTaskStarter.js";
import { TenantSwitch } from "./TenantSwitch.js";

/* Moves an installed tenant to another storage, in one background task: copy, switch, catch up. */
export const TenantMoveFeature = createFeature({
    name: "TenantManagerTenantMove",
    register(container) {
        container.register(TenantMovesRepository).inSingletonScope();
        container.register(TenantMoveMessages).inSingletonScope();
        container.register(MoveTargetChecker).inSingletonScope();
        container.register(TenantCopying).inSingletonScope();
        container.register(TenantSwitch).inSingletonScope();
        container.register(TenantCatchingUp).inSingletonScope();
        container.register(TenantMoveRunner).inSingletonScope();
        container.register(TenantMoveTaskStarter).inSingletonScope();
        container.register(MoveTenantTask);
        container.register(MoveTenantToStorageUseCase);
        container.register(CancelTenantMoveUseCase);
        container.register(RetryTenantMoveUseCase);
        container.register(GetTenantMoveUseCase);
        container.register(ListTenantMovesUseCase);
        container.register(ForgetTenantMovesOnTenantDeleteHandler);
        container.register(TenantMovesSchema);
    }
});
