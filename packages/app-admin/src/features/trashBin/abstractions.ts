import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

/*
 * The trash bin is shared: each app that has one (Headless CMS, Website Builder) implements the
 * gateways for its own records, and app-admin's use cases and presenter do the rest.
 */

// ---------------------------------------------------------------------------
// TrashBinItem — universal row type
// ---------------------------------------------------------------------------

export interface TrashBinIdentity {
    id: string;
    displayName: string;
    type: string;
}

export interface TrashBinLocation {
    folderId: string | undefined;
}

export interface TrashBinItem {
    id: string;
    title: string;
    location: TrashBinLocation;
    createdBy: TrashBinIdentity;
    deletedBy: TrashBinIdentity;
    deletedOn: string;
    [key: string]: any;
}

// ---------------------------------------------------------------------------
// Gateways: implemented by each app. They throw `GatewayError`, never return it.
// ---------------------------------------------------------------------------

export interface ITrashBinListGatewayParams {
    where?: Record<string, unknown>;
    sort?: string[];
    limit?: number;
    after?: string;
    search?: string;
}

export interface ITrashBinListMeta {
    cursor: string | null;
    hasMoreItems: boolean;
    totalCount: number;
}

export interface ITrashBinListGatewayResult {
    data: TrashBinItem[];
    meta: ITrashBinListMeta;
}

export interface ITrashBinListGateway {
    execute(params: ITrashBinListGatewayParams): Promise<ITrashBinListGatewayResult>;
}

export const TrashBinListGateway = createAbstraction<ITrashBinListGateway>("TrashBinListGateway");

export namespace TrashBinListGateway {
    export type Interface = ITrashBinListGateway;
    export type Params = ITrashBinListGatewayParams;
    export type Result = ITrashBinListGatewayResult;
    export type Error = GatewayError;
}

export interface ITrashBinDeleteGateway {
    /** Resolves `false` when the delete was not carried out (for example a dismissed dialog). */
    execute(id: string): Promise<boolean>;
}

export const TrashBinDeleteGateway =
    createAbstraction<ITrashBinDeleteGateway>("TrashBinDeleteGateway");

export namespace TrashBinDeleteGateway {
    export type Interface = ITrashBinDeleteGateway;
    export type Error = GatewayError;
}

export interface ITrashBinRestoreGateway {
    execute(id: string): Promise<TrashBinItem>;
}

export const TrashBinRestoreGateway =
    createAbstraction<ITrashBinRestoreGateway>("TrashBinRestoreGateway");

export namespace TrashBinRestoreGateway {
    export type Interface = ITrashBinRestoreGateway;
    export type Error = GatewayError;
}

export interface ITrashBinBulkActionParams {
    action: string;
    where?: Record<string, unknown>;
    search?: string;
}

export interface ITrashBinBulkActionResult {
    id: string;
}

export interface ITrashBinBulkActionGateway {
    execute(params: ITrashBinBulkActionParams): Promise<ITrashBinBulkActionResult>;
}

export const TrashBinBulkActionGateway = createAbstraction<ITrashBinBulkActionGateway>(
    "TrashBinBulkActionGateway"
);

export namespace TrashBinBulkActionGateway {
    export type Interface = ITrashBinBulkActionGateway;
    export type Params = ITrashBinBulkActionParams;
    export type Result = ITrashBinBulkActionResult;
    export type Error = GatewayError;
}

// ---------------------------------------------------------------------------
// Use cases: pass-through (no repository), so each turns its gateway's error into a failed
// `Result` itself.
// ---------------------------------------------------------------------------

export interface ITrashBinErrors {
    domain: DomainError;
}

type TrashBinError = ITrashBinErrors[keyof ITrashBinErrors];

export interface IListTrashBinItemsUseCase {
    execute(
        params: ITrashBinListGatewayParams
    ): Promise<Result<ITrashBinListGatewayResult, TrashBinError>>;
}

export const ListTrashBinItemsUseCase = createAbstraction<IListTrashBinItemsUseCase>(
    "ListTrashBinItemsUseCase"
);

export namespace ListTrashBinItemsUseCase {
    export type Interface = IListTrashBinItemsUseCase;
    export type Params = ITrashBinListGatewayParams;
    export type Error = TrashBinError;
    export type Return = Promise<Result<ITrashBinListGatewayResult, TrashBinError>>;
}

export interface IDeleteTrashBinItemUseCase {
    /** Its value is `false` when the delete was not carried out, and the item stays. */
    execute(id: string): Promise<Result<boolean, TrashBinError>>;
}

export const DeleteTrashBinItemUseCase = createAbstraction<IDeleteTrashBinItemUseCase>(
    "DeleteTrashBinItemUseCase"
);

export namespace DeleteTrashBinItemUseCase {
    export type Interface = IDeleteTrashBinItemUseCase;
    export type Error = TrashBinError;
    export type Return = Promise<Result<boolean, TrashBinError>>;
}

export interface IRestoreTrashBinItemUseCase {
    execute(id: string): Promise<Result<TrashBinItem, TrashBinError>>;
}

export const RestoreTrashBinItemUseCase = createAbstraction<IRestoreTrashBinItemUseCase>(
    "RestoreTrashBinItemUseCase"
);

export namespace RestoreTrashBinItemUseCase {
    export type Interface = IRestoreTrashBinItemUseCase;
    export type Error = TrashBinError;
    export type Return = Promise<Result<TrashBinItem, TrashBinError>>;
}

export interface ITrashBinBulkActionUseCase {
    execute(
        params: ITrashBinBulkActionParams
    ): Promise<Result<ITrashBinBulkActionResult, TrashBinError>>;
}

export const TrashBinBulkActionUseCase = createAbstraction<ITrashBinBulkActionUseCase>(
    "TrashBinBulkActionUseCase"
);

export namespace TrashBinBulkActionUseCase {
    export type Interface = ITrashBinBulkActionUseCase;
    export type Params = ITrashBinBulkActionParams;
    export type Error = TrashBinError;
    export type Return = Promise<Result<ITrashBinBulkActionResult, TrashBinError>>;
}
