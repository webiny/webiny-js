import type { ProjectStatus } from "@webiny/wcp";
import type { WcpEnvironment } from "@webiny/wcp";
import type { WcpEnvironmentDto } from "@webiny/wcp";
import type { ProjectPackageFeatures } from "@webiny/wcp/types.js";

export interface WcpProject {
    status: ProjectStatus;
    environment: WcpEnvironment | null;
}

export interface WcpProjectDto {
    package: {
        features: {
            status?: ProjectPackageFeatures["status"];
        };
    } | null;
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
