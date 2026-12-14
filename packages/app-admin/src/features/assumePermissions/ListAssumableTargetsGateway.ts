import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ListAssumableTargetsGateway as Abstraction } from "./abstractions.js";
import { ASSUME_PERMISSIONS_HEADER } from "./assumePermissionsHeader.js";

const ROLES_FIELD = /* GraphQL */ `
    roles: listRoles {
        data {
            id
            name
        }
        error {
            code
            message
            data
        }
    }
`;

const TEAMS_FIELD = /* GraphQL */ `
    teams: listTeams {
        data {
            id
            name
        }
        error {
            code
            message
            data
        }
    }
`;

const LIST_ROLES = /* GraphQL */ `
    query ListAssumableRoles {
        security {
            ${ROLES_FIELD}
        }
    }
`;

const LIST_ROLES_AND_TEAMS = /* GraphQL */ `
    query ListAssumableRolesAndTeams {
        security {
            ${ROLES_FIELD}
            ${TEAMS_FIELD}
        }
    }
`;

interface ListResponse<T> {
    data: T[] | null;
    error: { code: string; message: string; data: Record<string, any> | null } | null;
}

interface Response {
    security: {
        roles: ListResponse<Abstraction.Dto["roles"][number]>;
        teams?: ListResponse<Abstraction.Dto["teams"][number]>;
    };
}

function unwrap<T>(response: ListResponse<T> | undefined): T[] {
    if (!response) {
        return [];
    }

    if (response.error) {
        throw new GatewayError(response.error);
    }

    return response.data ?? [];
}

class ListAssumableTargetsGatewayImpl implements Abstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(params: { includeTeams: boolean }): Abstraction.Return {
        const query = params.includeTeams ? LIST_ROLES_AND_TEAMS : LIST_ROLES;

        /*
         * An explicit, empty assume-permissions header. The client decorator leaves a header the
         * caller set alone, and the API reads an empty value as "no preview", so this one request
         * runs as the signed-in user even while the rest of the Admin runs as the previewed role.
         */
        let response: Response;
        try {
            response = await this.client.execute<Response>({
                query,
                headers: { [ASSUME_PERMISSIONS_HEADER]: "" }
            });
        } catch (error) {
            throw GatewayError.from(error);
        }

        const roles = unwrap(response.security.roles);
        const teams = unwrap(response.security.teams);

        return { roles, teams };
    }
}

export const ListAssumableTargetsGateway = Abstraction.createImplementation({
    implementation: ListAssumableTargetsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
