// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { WorkflowConfigGateway } from "~/admin/config/gateway/abstractions.js";
import { WorkflowConfigRepository } from "~/admin/config/repository/WorkflowConfigRepository.js";
import { createFakeConfigGateway } from "~/admin/config/testing/fakeWorkflowConfigGateway.js";
import type { FakeWorkflowConfigGateway } from "~/admin/config/testing/fakeWorkflowConfigGateway.js";
import { createWorkflowUserDto } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowUserListDto } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowUserSummary } from "~/admin/editor/testing/editorFixtures.js";
import { ListWorkflowUsersUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListWorkflowUsersUseCase } from "./ListWorkflowUsersUseCase.js";

const userParams: UseCaseAbstraction.Params = {
    search: "iv",
    ids: null,
    teamIds: ["team-1"],
    limit: 20
};

describe("ListWorkflowUsersUseCase", () => {
    let gateway: FakeWorkflowConfigGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeConfigGateway();
        const container = new Container();
        container.registerInstance(WorkflowConfigGateway, gateway);
        container.register(WorkflowConfigRepository).inSingletonScope();
        container.register(ListWorkflowUsersUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("lists the users with the params passed through, the team ids and the missing ids", async () => {
        gateway.listUsers.mockResolvedValue(
            createWorkflowUserListDto({
                users: [
                    createWorkflowUserDto({ id: "user-1", teamIds: ["team-1", "team-2"] }),
                    createWorkflowUserDto({ id: "user-2", displayName: "Maja Kos", teamIds: [] })
                ],
                missingIds: ["user-gone"]
            })
        );

        const result = (await useCase.execute(userParams)).value;

        expect(gateway.listUsers).toHaveBeenCalledTimes(1);
        expect(gateway.listUsers).toHaveBeenCalledWith(userParams);
        expect(result.users).toEqual([
            createWorkflowUserSummary({ id: "user-1", teamIds: ["team-1", "team-2"] }),
            createWorkflowUserSummary({ id: "user-2", displayName: "Maja Kos", teamIds: [] })
        ]);
        expect(result.missingIds).toEqual(["user-gone"]);
    });

    it("returns a server error of the gateway wrapped in a DomainError, with its code and data", async () => {
        const error = new GatewayError({
            message: "Not authorized.",
            code: "Workflows/Workflow/NotAuthorized",
            data: { action: "use workflows" }
        });
        gateway.listUsers.mockRejectedValue(error);

        const errorFailure = (await useCase.execute(userParams)).error;
        expect(errorFailure).toBeInstanceOf(DomainError);
        expect((errorFailure as DomainError).reason).toBe(error);
    });
});
