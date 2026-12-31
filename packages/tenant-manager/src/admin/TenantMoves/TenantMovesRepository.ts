import { makeAutoObservable } from "mobx";
import { observable } from "mobx";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { ContentEntriesCacheProvider } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import { TenantMoveNotFoundError } from "~/admin/domain/errors.js";
import { FollowedMove } from "~/admin/domain/FollowedMove.js";
import type { FollowedMoveData } from "~/admin/domain/FollowedMove.js";
import { TenantMove } from "~/admin/domain/TenantMove.js";
import type { TenantMoveSummary } from "~/admin/domain/TenantMove.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantMovesGateway } from "./abstractions.js";
import { TenantMovesRepository as RepositoryAbstraction } from "./abstractions.js";

type Internals =
    | "moves"
    | "followed"
    | "requestCount"
    | "answeredBy"
    | "followedBy"
    | "gateway"
    | "cacheProvider";

class TenantMovesRepositoryImpl implements RepositoryAbstraction.Interface {
    private moves = observable.map<string, TenantMove>({}, { deep: false });
    private followed = observable.map<string, FollowedMove>({}, { deep: false });
    /* The list and the panel ask at the same time, and their answers can arrive in any order. */
    private requestCount = 0;
    /* Per tenant, the number of the request whose answer is shown. */
    private answeredBy = new Map<string, number>();
    /* The same for what only `follow` reads. */
    private followedBy = new Map<string, number>();

    constructor(
        private gateway: TenantMovesGateway.Interface,
        private cacheProvider: ContentEntriesCacheProvider.Interface
    ) {
        makeAutoObservable<this, Internals>(this, {
            moves: false,
            followed: false,
            requestCount: false,
            answeredBy: false,
            followedBy: false,
            gateway: false,
            cacheProvider: false
        });
    }

    getMove(tenantId: string): TenantMove | undefined {
        return this.moves.get(tenantId);
    }

    getFollowed(tenantId: string): FollowedMove | undefined {
        const move = this.moves.get(tenantId);
        const followed = this.followed.get(tenantId);
        return move && followed?.isAbout(move) ? followed : undefined;
    }

    async load(tenantIds: string[]): RepositoryAbstraction.LoadReturn {
        const request = ++this.requestCount;
        let records: TenantMoveSummary[];
        try {
            records = await this.gateway.list(tenantIds);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
        this.applyAnswer(records, request);
        return Result.ok();
    }

    async follow(tenantId: string): RepositoryAbstraction.Return {
        const request = ++this.requestCount;
        let data: FollowedMoveData | null;
        try {
            data = await this.gateway.get(tenantId);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
        if (!data) {
            return Result.fail(new TenantMoveNotFoundError());
        }
        this.applyFollowed(data, request);
        return Result.ok();
    }

    async start(tenantId: string, storage: string): RepositoryAbstraction.Return {
        return this.keep(() => this.gateway.start(tenantId, storage));
    }

    async cancel(move: TenantMove): RepositoryAbstraction.Return {
        return this.change(move, () => this.gateway.cancel(move.tenantId, move.id));
    }

    async retry(move: TenantMove): RepositoryAbstraction.Return {
        return this.change(move, () => this.gateway.retry(move.tenantId, move.id));
    }

    private applyAnswer(records: TenantMoveSummary[], request: number): void {
        for (const record of records) {
            this.accept(record, request);
        }
    }

    private applyFollowed(data: FollowedMoveData, request: number): void {
        this.accept(data.move, request);
        const { tenantId } = data.move;
        const followed = FollowedMove.from(data);
        const move = this.moves.get(tenantId);
        const isOvertaken = (this.followedBy.get(tenantId) ?? 0) > request;
        // The list may have overtaken it, but the list doesn't read the rounds and the conflicts.
        if (!isOvertaken && move && followed.isAbout(move)) {
            this.followedBy.set(tenantId, request);
            this.followed.set(tenantId, followed);
        }
    }

    /* Shows the answer if it's news. */
    private accept(record: TenantMoveSummary, request: number): void {
        const answer = TenantMove.from(record);
        const { tenantId } = answer;
        const known = this.moves.get(tenantId);
        const isOvertaken = (this.answeredBy.get(tenantId) ?? 0) > request;
        if (isOvertaken || (known && !known.isReplacedBy(answer))) {
            return;
        }
        this.answeredBy.set(tenantId, request);
        this.moves.set(tenantId, answer);
        if (answer.isSwitched() && !known?.isSwitched()) {
            this.showStorage(answer);
        }
    }

    private async change(
        { tenantId }: TenantMove,
        send: () => TenantMovesGateway.Return
    ): RepositoryAbstraction.Return {
        const result = await this.keep(send);
        if (result.isFail()) {
            await this.load([tenantId]);
        }
        return result;
    }

    private async keep(send: () => TenantMovesGateway.Return): RepositoryAbstraction.Return {
        const request = ++this.requestCount;
        let record: TenantMoveSummary | null;
        try {
            record = await send();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
        if (!record) {
            return Result.fail(new TenantMoveNotFoundError());
        }
        this.applyAnswer([record], request);
        return Result.ok();
    }

    /* What the switch wrote to the tenant's entry, which the list was loaded without. */
    private showStorage({ tenantId, target }: TenantMove): void {
        const cache = this.cacheProvider.get(TENANT_MODEL_ID);
        cache.updateItems(item => {
            if (item.entryId !== tenantId) {
                return item;
            }
            const extensions = { ...item.values.extensions, storage: target };
            return { ...item, values: { ...item.values, extensions } };
        });
    }
}

export const TenantMovesRepository = RepositoryAbstraction.createImplementation({
    implementation: TenantMovesRepositoryImpl,
    dependencies: [TenantMovesGateway, ContentEntriesCacheProvider]
});
