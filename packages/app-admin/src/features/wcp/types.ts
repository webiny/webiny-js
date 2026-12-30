import type { WcpEnvironmentDto } from "@webiny/wcp";
import type { ProjectStatusMessage } from "@webiny/wcp/types.js";

export interface WcpProjectStatusDto {
    message: ProjectStatusMessage | null;
}

export interface WcpProjectDto {
    status: WcpProjectStatusDto | null;
    environment: WcpEnvironmentDto | null;
}

export interface GetWcpProjectResponse {
    wcp: {
        getProject: {
            data: WcpProjectDto | null;
            error: {
                message: string;
                code: string;
                data: any;
            } | null;
        };
    };
}

export interface AaclPermission {
    name: "aacl";
    legacy: boolean;
    teams: boolean;
}
