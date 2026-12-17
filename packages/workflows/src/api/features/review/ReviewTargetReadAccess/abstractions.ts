import { createAbstraction } from "@webiny/feature/api";
import type { RoutingReadScope } from "~/api/domain/routing/types.js";

export interface ReviewTargetReadUser {
    id: string;
    displayName: string;
    teams?: string[];
}

export interface ReviewTargetReadUsersParams {
    model: string;
    read: RoutingReadScope;
    users: ReviewTargetReadUser[];
    limit?: number;
}

export interface ReviewTargetReadTarget {
    model: string;
    targetId: string;
    targetRevisionId: string;
}

export interface IReviewTargetReadAccess {
    canHandle(model: string): boolean;
    filterReadableUsers(params: ReviewTargetReadUsersParams): Promise<string[]>;
    canCurrentIdentityRead(params: ReviewTargetReadTarget): Promise<boolean>;
}

export const ReviewTargetReadAccess =
    createAbstraction<IReviewTargetReadAccess>("ReviewTargetReadAccess");

export namespace ReviewTargetReadAccess {
    export type Interface = IReviewTargetReadAccess;
    export type User = ReviewTargetReadUser;
    export type UsersParams = ReviewTargetReadUsersParams;
    export type Target = ReviewTargetReadTarget;
}
