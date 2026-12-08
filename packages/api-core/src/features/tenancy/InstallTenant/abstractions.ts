import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { IEventHandler } from "~/features/eventPublisher/index.js";
import type { DomainEvent } from "~/features/eventPublisher/index.js";
import type { Tenant } from "~/types/tenancy.js";
import type { TenantInstalledPayload } from "./events.js";
import { InstallTenantError } from "./errors.js";
import { InstallationDependencyError } from "./errors.js";

export type { Tenant };

/**
 * Errors
 */
export interface IInstallTenantErrors {
    base: InstallTenantError;
    dependency: InstallationDependencyError;
}

/**
 * Types
 */
export interface AppInstallationData {
    app: string;
    data: Record<string, any>;
}

export interface TenantInstallationInput {
    tenant: Tenant;
    installationInput: AppInstallationData[];
}

export interface IAppInstaller<TData = Record<string, any>> {
    readonly alwaysRun?: boolean;
    readonly appName: string;
    readonly dependsOn: string[];

    /**
     * Perform the installation
     * If this succeeds, uninstall() MUST be able to revert it
     */
    install(tenant: Tenant, data: TData): Promise<void>;

    /**
     * Revert the installation
     * Called if any subsequent installer fails
     */
    uninstall(tenant: Tenant): Promise<void>;
}

/** Install an application on a tenant with rollback support. */
export const AppInstaller = createAbstraction<IAppInstaller>("AppInstaller");

export namespace AppInstaller {
    export type Interface<T = any> = IAppInstaller<T>;
}

export interface IInstallTenantUseCase {
    execute(
        input: TenantInstallationInput
    ): Promise<Result<void, IInstallTenantErrors[keyof IInstallTenantErrors]>>;
}

/** Run all app installers for a tenant. */
export const InstallTenantUseCase =
    createAbstraction<IInstallTenantUseCase>("InstallTenantUseCase");

export namespace InstallTenantUseCase {
    export type Interface = IInstallTenantUseCase;
    export type Input = TenantInstallationInput;
    export type Errors = IInstallTenantErrors[keyof IInstallTenantErrors];
}

/** Hook into tenant lifecycle after a tenant is installed. */
export const TenantInstalledEventHandler = createAbstraction<
    IEventHandler<DomainEvent<TenantInstalledPayload>>
>("TenantInstalledEventHandler");

export namespace TenantInstalledEventHandler {
    export type Interface = IEventHandler<DomainEvent<TenantInstalledPayload>>;
    export type Event = DomainEvent<TenantInstalledPayload>;
}
