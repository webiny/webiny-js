import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ListAuditLogsFeature } from "~/features/listAuditLogs/feature.js";

const createUseCase = (respond: () => unknown) => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    ListAuditLogsFeature.register(container);
    return ListAuditLogsFeature.resolve(container).useCase;
};

const rawAuditLog = {
    id: "log-1",
    createdBy: { id: "user-1", displayName: "John Doe", type: "admin" },
    createdOn: "2026-01-01T00:00:00.000Z",
    app: "cms",
    action: "create",
    message: "Entry created.",
    entity: "entry",
    entityId: "entry-1",
    tags: [],
    expiresAt: "2027-01-01T00:00:00.000Z",
    content: "{}"
};

describe("ListAuditLogs", () => {
    it("returns the audit logs and meta", async () => {
        const useCase = createUseCase(() => ({
            auditLogs: {
                listAuditLogs: {
                    data: [rawAuditLog],
                    meta: { hasMoreItems: true, cursor: "next" },
                    error: null
                }
            }
        }));

        const result = await useCase.execute({ where: {} });

        expect(result.isOk()).toBe(true);
        expect(result.value.records).toHaveLength(1);
        expect(result.value.records[0].id).toBe("log-1");
        expect(result.value.meta).toEqual({ hasMoreItems: true, cursor: "next" });
    });

    it("fails with the API's error, code and data unchanged", async () => {
        const useCase = createUseCase(() => ({
            auditLogs: {
                listAuditLogs: {
                    data: null,
                    meta: null,
                    error: {
                        code: "Security/Identity/NotAuthorized",
                        message: "Not authorized!",
                        data: { reason: "al" }
                    }
                }
            }
        }));

        const result = await useCase.execute({ where: {} });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.message).toBe("Not authorized!");
        expect(result.error.is("Security/Identity/NotAuthorized")).toBe(true);
        expect(result.error.data).toEqual({ reason: "al" });
    });

    it("fails with Core/Error/Unknown when the client throws", async () => {
        const useCase = createUseCase(() => {
            throw new Error("Network error: offline");
        });

        const result = await useCase.execute({ where: {} });

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Core/Error/Unknown")).toBe(true);
        expect(result.error.message).toBe("Network error: offline");
    });
});
