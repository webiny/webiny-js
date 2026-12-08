import type { Client } from "~/client.js";
import { OpenSearchCatHealth } from "~/operations/OpenSearchCatHealth.js";
import { OpenSearchCatNodes } from "~/operations/OpenSearchCatNodes.js";
import type { IOpenSearchCatHealthResponse } from "~/operations/types.js";
import type { IOpenSearchCatNodesResponse } from "~/operations/types.js";
import { OpenSearchCatClusterHealthStatus } from "~/operations/types.js";
import { UnhealthyClusterError } from "~/utils/waitUntilHealthy/UnhealthyClusterError.js";
import type { ClusterHealthReason } from "./reason/index.js";
import type { MemoryReason } from "./reason/index.js";
import type { ProcessorReason } from "./reason/index.js";
import { createClusterHealthStatusReason } from "./reason/index.js";
import { createMemoryReason } from "./reason/index.js";
import { createProcessorReason } from "./reason/index.js";
import { WaitingHealthyClusterAbortedError } from "./WaitingHealthyClusterAbortedError.js";

const WAITING_TIME_STEP = 10;

export type WaitingReason = ProcessorReason | MemoryReason | ClusterHealthReason;

export interface IWaitUntilHealthyParams {
    /**
     * Minimum status allowed, otherwise the cluster is considered unhealthy.
     */
    minClusterHealthStatus:
        | OpenSearchCatClusterHealthStatus.Green
        | OpenSearchCatClusterHealthStatus.Yellow;
    /**
     * Maximum processor percent allowed, otherwise the cluster is considered unhealthy.
     */
    maxProcessorPercent: number;
    /**
     * Maximum RAM percent allowed, otherwise the cluster is considered unhealthy.
     */
    maxRamPercent?: number;
    /**
     * Maximum time to wait in seconds.
     * This is to prevent infinite waiting in case the cluster never becomes healthy.
     */
    maxWaitingTime: number;
    /**
     * Time in seconds to wait between each check.
     * This is to prevent spamming the cluster with requests.
     * Default is WAITING_TIME_STEP seconds.
     */
    waitingTimeStep?: number;
}

export interface IWaitOptionsOnUnhealthyParams {
    startedAt: Date;
    mustEndAt: Date;
    waitingTimeStep: number;
    runs: number;
    waitingReason: WaitingReason;
}

export interface IWaitOptionsOnTimeoutParams {
    startedAt: Date;
    mustEndAt: Date;
    waitingTimeStep: number;
    runs: number;
    waitingReason: WaitingReason;
}

export interface IWaitOptions {
    onUnhealthy?(params: IWaitOptionsOnUnhealthyParams): Promise<void>;
    onTimeout?(params: IWaitOptionsOnTimeoutParams): Promise<void>;
}

export interface IWaitUntilHealthyWaitResponse {
    runningTime: number;
    runs: number;
}

class WaitUntilHealthy {
    private readonly client: Client;
    private readonly options: IWaitUntilHealthyParams;

    private readonly catHealth: OpenSearchCatHealth;
    private readonly catNodes: OpenSearchCatNodes;

    private aborted = false;

    public constructor(client: Client, options: IWaitUntilHealthyParams) {
        this.client = client;
        this.options = options;

        this.catHealth = new OpenSearchCatHealth(this.client);
        this.catNodes = new OpenSearchCatNodes(this.client);
    }

    public abort(): void {
        this.aborted = true;
    }
    /**
     * @throws UnhealthyClusterError
     * @throws WaitingHealthyClusterAbortedError
     */
    public async wait(options?: IWaitOptions): Promise<IWaitUntilHealthyWaitResponse> {
        if (this.aborted) {
            throw new WaitingHealthyClusterAbortedError(
                `Waiting for the cluster to become healthy was aborted even before it started.`
            );
        }
        const startedAt = new Date();
        const mustEndAt = new Date(startedAt.getTime() + this.options.maxWaitingTime * 1000);
        const waitingTimeStep = this.options.waitingTimeStep || WAITING_TIME_STEP;
        let runs = 1;
        let waitingReason: WaitingReason | false;
        while ((waitingReason = await this.shouldWait())) {
            if (new Date() >= mustEndAt) {
                if (options?.onTimeout) {
                    await options.onTimeout({
                        startedAt,
                        mustEndAt,
                        waitingTimeStep,
                        waitingReason,
                        runs
                    });
                }
                throw new UnhealthyClusterError(this.options.maxWaitingTime);
            } else if (options?.onUnhealthy) {
                await options.onUnhealthy({
                    startedAt,
                    mustEndAt,
                    waitingTimeStep,
                    waitingReason,
                    runs
                });
            }
            /**
             * Abort check is separated from other IFs because it can be aborted in onUnhealthy callback.
             */
            if (this.aborted) {
                throw new WaitingHealthyClusterAbortedError();
            }
            runs++;
            await new Promise(resolve => {
                setTimeout(resolve, waitingTimeStep * 1000);
            });
        }

        const runningTime = new Date().getTime() - startedAt.getTime();

        return {
            runningTime,
            runs
        };
    }

    private async shouldWait(): Promise<WaitingReason | false> {
        let health: IOpenSearchCatHealthResponse;
        let nodes: IOpenSearchCatNodesResponse;
        try {
            health = await this.catHealth.getHealth();
        } catch (ex) {
            return createClusterHealthStatusReason({
                description: ex.message,
                minimum: this.options.minClusterHealthStatus,
                current: OpenSearchCatClusterHealthStatus.Red
            });
        }
        try {
            nodes = await this.catNodes.getNodes();
        } catch (ex) {
            return createClusterHealthStatusReason({
                description: ex.message,
                minimum: this.options.minClusterHealthStatus,
                current: OpenSearchCatClusterHealthStatus.Red
            });
        }

        const currentStatus = this.toClusterHealthStatus(health.status);
        const clusterHealthStatus = this.transformClusterHealthStatus(currentStatus);
        const minClusterHealthStatus = this.transformClusterHealthStatus(
            this.options.minClusterHealthStatus
        );
        if (clusterHealthStatus > minClusterHealthStatus) {
            return createClusterHealthStatusReason({
                minimum: this.options.minClusterHealthStatus,
                current: currentStatus
            });
        }

        const processorPercent = this.getProcessorPercent(nodes);
        if (processorPercent > this.options.maxProcessorPercent) {
            return createProcessorReason({
                maximum: this.options.maxProcessorPercent,
                current: processorPercent
            });
        }
        /**
         * Possibly no max ram definition?
         */
        if (this.options.maxRamPercent === undefined) {
            return false;
        }

        const ramPercent = this.getRamPercent(nodes);
        if (ramPercent > this.options.maxRamPercent) {
            return createMemoryReason({
                maximum: this.options.maxRamPercent,
                current: ramPercent
            });
        }
        return false;
    }

    private getProcessorPercent(nodes: IOpenSearchCatNodesResponse): number {
        const total = nodes.reduce<number>((total, node) => {
            return total + parseFloat(node.cpu || "0");
        }, 0);
        return total / nodes.length;
    }

    private getRamPercent(nodes: IOpenSearchCatNodesResponse): number {
        const total = nodes.reduce<number>((total, node) => {
            return total + parseFloat(node["ram.percent"] || "0");
        }, 0);
        return total / nodes.length;
    }

    private toClusterHealthStatus(status?: string): OpenSearchCatClusterHealthStatus {
        switch (status) {
            case "green":
                return OpenSearchCatClusterHealthStatus.Green;
            case "yellow":
                return OpenSearchCatClusterHealthStatus.Yellow;
            default:
                return OpenSearchCatClusterHealthStatus.Red;
        }
    }

    private transformClusterHealthStatus(status: OpenSearchCatClusterHealthStatus): number {
        switch (status) {
            case OpenSearchCatClusterHealthStatus.Green:
                return 1;
            case OpenSearchCatClusterHealthStatus.Yellow:
                return 2;
            case OpenSearchCatClusterHealthStatus.Red:
                return 3;
            default:
                return 99;
        }
    }
}

export type { WaitUntilHealthy };

export const createWaitUntilHealthy = (
    client: Client,
    params: IWaitUntilHealthyParams
): WaitUntilHealthy => {
    return new WaitUntilHealthy(client, params);
};
