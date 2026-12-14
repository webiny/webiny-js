import type { WorkflowUserList } from "~/admin/editor/domain/types.js";
import type { WorkflowUserSummary } from "~/admin/editor/domain/types.js";
import type { WorkflowUserDto } from "./dto.js";
import type { WorkflowUserListDto } from "./dto.js";

const mapWorkflowUser = (dto: WorkflowUserDto): WorkflowUserSummary => {
    return {
        id: dto.id,
        displayName: dto.displayName,
        teamIds: [...(dto.teamIds ?? [])],
        teams: (dto.teams ?? []).map(team => ({ id: team.id, name: team.name }))
    };
};

export const mapWorkflowUserList = (dto: WorkflowUserListDto): WorkflowUserList => {
    return {
        users: dto.users.map(mapWorkflowUser),
        missingIds: [...dto.missingIds]
    };
};
