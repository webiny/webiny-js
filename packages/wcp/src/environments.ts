import { getWcpApiUrl } from "./urls.js";
import type { WcpEnvironmentResponseDto } from "./types.js";

const DEFAULT_TIMEOUT_MS = 10_000;

interface FetchWcpEnvironmentParams {
    apiKey: string;
    orgId: string;
    projectId: string;
    timeoutMs?: number;
}

// Throws on anything but a successful answer, so each caller decides how to fall back.
export const fetchWcpEnvironment = async (
    params: FetchWcpEnvironmentParams
): Promise<WcpEnvironmentResponseDto> => {
    const { apiKey, orgId, projectId, timeoutMs = DEFAULT_TIMEOUT_MS } = params;

    const orgPath = encodeURIComponent(orgId);
    const projectPath = encodeURIComponent(projectId);
    const url = getWcpApiUrl(`/orgs/${orgPath}/projects/${projectPath}/environment`);

    const response = await fetch(url, {
        headers: { authorization: apiKey },
        signal: AbortSignal.timeout(timeoutMs)
    });

    if (!response.ok) {
        throw new Error(`WCP returned ${response.status} for the project environment.`);
    }

    const body: { environment?: WcpEnvironmentResponseDto } = await response.json();
    if (!body.environment) {
        throw new Error("WCP returned no project environment.");
    }

    return body.environment;
};
