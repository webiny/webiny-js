import { describe, test, expect } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { createPermissionsFeature } from "@webiny/api-core/features/security/permissions/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/abstractions.js";
import type { IIdentityContext } from "@webiny/api-core/features/security/IdentityContext/abstractions.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { WB_PERMISSIONS_SCHEMA } from "~/domain/permissionsSchema.js";
import { WbPermissions } from "~/features/permissions/abstractions.js";
import { DeleteVariantUseCase } from "~/features/variants/DeleteVariant/DeleteVariantUseCase.js";
import { DeleteVariantUseCase as DeleteVariantUseCaseAbstraction } from "~/features/variants/DeleteVariant/abstractions/DeleteVariantUseCase.js";
import { DeleteVariantRepository } from "~/features/variants/DeleteVariant/abstractions/DeleteVariantRepository.js";
import { GetVariantByIdRepository } from "~/features/variants/GetVariantById/abstractions/GetVariantByIdRepository.js";
import { DeleteExperimentUseCase } from "~/features/experiments/DeleteExperiment/DeleteExperimentUseCase.js";
import { DeleteExperimentUseCase as DeleteExperimentUseCaseAbstraction } from "~/features/experiments/DeleteExperiment/abstractions/DeleteExperimentUseCase.js";
import { DeleteExperimentRepository } from "~/features/experiments/DeleteExperiment/abstractions/DeleteExperimentRepository.js";
import { GetExperimentByIdRepository } from "~/features/experiments/GetExperimentById/abstractions/GetExperimentByIdRepository.js";

const WbPermissionsFeature = createPermissionsFeature(WB_PERMISSIONS_SCHEMA, WbPermissions);

function createIdentityContext(permissions: SecurityPermission[]): IIdentityContext {
    return {
        hasFullAccess: async () => false,
        getPermission: async (name: string) => permissions.find(p => p.name === name) ?? null,
        getPermissions: async (name: string) =>
            permissions.filter(
                p => p.name === name || (p.name.endsWith("*") && name.startsWith(p.name.slice(0, -1)))
            ),
        getIdentity: () => ({ id: "user-1", displayName: "User 1", type: "test" }),
        listPermissions: async () => permissions,
        setIdentity: () => {},
        withIdentity: async (_identity: any, cb: any) => cb(),
        withoutAuthorization: async (cb: any) => cb(),
        isAuthorizationEnabled: () => true
    } as unknown as IIdentityContext;
}

describe("DeleteVariantUseCase & DeleteExperimentUseCase ownership enforcement", () => {
    test("DeleteVariantUseCase allows deleting own variant and rejects other user's variant under own: true", async () => {
        const container = new Container();
        container.registerInstance(
            IdentityContext,
            createIdentityContext([{ name: "wb.page", own: true, rwd: "rwd" }])
        );
        WbPermissionsFeature.register(container);

        let deletedId: string | null = null;
        container.registerInstance(GetVariantByIdRepository, {
            execute: async (id: string) =>
                Result.ok({
                    id,
                    createdBy: { id: id === "own-var" ? "user-1" : "other-user" }
                } as any)
        });
        container.registerInstance(DeleteVariantRepository, {
            execute: async ({ id }) => {
                deletedId = id;
                return Result.ok(true);
            }
        });
        container.register(DeleteVariantUseCase);

        const useCase = container.resolve(DeleteVariantUseCaseAbstraction);

        const otherResult = await useCase.execute({ id: "other-var" });
        expect(otherResult.isFail()).toBe(true);
        expect(deletedId).toBeNull();

        const ownResult = await useCase.execute({ id: "own-var" });
        expect(ownResult.isOk()).toBe(true);
        expect(deletedId).toBe("own-var");
    });

    test("DeleteExperimentUseCase allows deleting own experiment and rejects other user's experiment under own: true", async () => {
        const container = new Container();
        container.registerInstance(
            IdentityContext,
            createIdentityContext([{ name: "wb.page", own: true, rwd: "rwd" }])
        );
        WbPermissionsFeature.register(container);

        let deletedId: string | null = null;
        container.registerInstance(GetExperimentByIdRepository, {
            execute: async (id: string) =>
                Result.ok({
                    id,
                    createdBy: { id: id === "own-exp" ? "user-1" : "other-user" }
                } as any)
        });
        container.registerInstance(DeleteExperimentRepository, {
            execute: async ({ id }) => {
                deletedId = id;
                return Result.ok(true);
            }
        });
        container.register(DeleteExperimentUseCase);

        const useCase = container.resolve(DeleteExperimentUseCaseAbstraction);

        const otherResult = await useCase.execute({ id: "other-exp" });
        expect(otherResult.isFail()).toBe(true);
        expect(deletedId).toBeNull();

        const ownResult = await useCase.execute({ id: "own-exp" });
        expect(ownResult.isOk()).toBe(true);
        expect(deletedId).toBe("own-exp");
    });
});
