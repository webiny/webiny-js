import { getWcpApiUrl } from "./urls.js";

interface GetWcpEnvironmentIdParams {
    orgId: string;
    projectId: string;
    projectEnvironmentApiKey: string;
}

/*
 * Asks WCP which environment an API key belongs to. CloudFront caches the answer per API key, so a
 * repeat call is served from the edge. Returns `null` on any failure: the environment ID only
 * decides whether the admin shows a notice, so it must never fail a request.
 */
export const getWcpEnvironmentId = async ({
    orgId,
    projectId,
    projectEnvironmentApiKey
}: GetWcpEnvironmentIdParams): Promise<string | null> => {
    const orgPath = encodeURIComponent(orgId);
    const projectPath = encodeURIComponent(projectId);
    const url = getWcpApiUrl(`/orgs/${orgPath}/projects/${projectPath}/environment`);

    try {
        const response = await fetch(url, { headers: { authorization: projectEnvironmentApiKey } });
        if (!response.ok) {
            console.warn(
                `Could not get the WCP environment for project "${orgId}/${projectId}": WCP answered ${response.status}.`
            );
            return null;
        }

        const body: { environment?: { id?: unknown } } = await response.json();
        const id = body.environment?.id;
        return typeof id === "string" ? id : null;
    } catch (e) {
        console.warn(
            `Could not get the WCP environment for project "${orgId}/${projectId}": ${e.message}`
        );
        return null;
    }
};
