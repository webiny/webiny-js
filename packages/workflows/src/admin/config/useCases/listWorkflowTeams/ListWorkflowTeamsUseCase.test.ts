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
import { createWorkflowTeamSummary } from "~/admin/editor/testing/editorFixtures.js";
import { ListWorkflowTeamsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListWorkflowTeamsUseCase } from "./ListWorkflowTeamsUseCase.js";

const teamParams: UseCaseAbstraction.Params = { search: "ed", ids: null, limit: 20 };

describe("ListWorkflowTeamsUseCase", () => {
    let gateway: FakeWorkflowConfigGateway;
    let useCase: UseCaseAbstraction.Interface;

    beforeEach(() => {
        gateway = createFakeConfigGateway();
        const container = new Container();
        container.registerInstance(WorkflowConfigGateway, gateway);
        container.register(WorkflowConfigRepository).inSingletonScope();
        container.register(ListWorkflowTeamsUseCase);
        useCase = container.resolve(UseCaseAbstraction);
    });

    it("lists the teams with the params passed through and the missing ids", async () => {
        gateway.listTeams.mockResolvedValue({
            teams: [createWorkflowTeamSummary({ memberCount: 0 })],
            missingIds: ["team-gone"]
        });

        const result = (await useCase.execute(teamParams)).value;

        expect(gateway.listTeams).toHaveBeenCalledTimes(1);
        expect(gateway.listTeams).toHaveBeenCalledWith(teamParams);
        expect(result.teams[0].memberCount).toBe(0);
        expect(result.missingIds).toEqual(["team-gone"]);
    });

    it("returns a server error of the gateway wrapped in a DomainError, with its code and data", async () => {
        const error = new GatewayError({
            message: "Not authorized.",
            code: "Workflows/Workflow/NotAuthorized",
            data: { action: "use workflows" }
        });
        gateway.listTeams.mockRejectedValue(error);

        const errorFailure = (await useCase.execute(teamParams)).error;
        expect(errorFailure).toBeInstanceOf(DomainError);
        expect((errorFailure as DomainError).reason).toBe(error);
    });
});
