import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { Tenant } from "~/types/tenancy.js";
import type { ListTenantsParams } from "~/types/tenancy.js";
import type { ListTenantsStorageParams } from "~/types/tenancy.js";

// Use Case Abstraction
/**
 * Lists tenants from the catalog. No `parent`: every tenant, at every level. With `parent`: its
 * direct children, or with `descendants: true` every tenant below it. An unknown parent has none.
 */
export interface IListTenantsUseCase {
    execute(params?: ListTenantsParams): Promise<Result<Tenant[]>>;
}

export const ListTenantsUseCase = createAbstraction<IListTenantsUseCase>("ListTenantsUseCase");

export namespace ListTenantsUseCase {
    export type Interface = IListTenantsUseCase;
}

// Repository Abstraction
export interface IListTenantsRepository {
    list(params?: ListTenantsStorageParams): Promise<Tenant[]>;
}

export const ListTenantsRepository =
    createAbstraction<IListTenantsRepository>("ListTenantsRepository");

export namespace ListTenantsRepository {
    export type Interface = IListTenantsRepository;
}

// Gateway Abstraction
export interface IListTenantsGateway {
    listTenants(params?: ListTenantsStorageParams): Promise<Tenant[]>;
}

export const ListTenantsGateway = createAbstraction<IListTenantsGateway>("ListTenantsGateway");

export namespace ListTenantsGateway {
    export type Interface = IListTenantsGateway;
}
