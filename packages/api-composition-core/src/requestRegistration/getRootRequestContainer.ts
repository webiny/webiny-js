import type { Container } from "@webiny/di";
import { ApiRequestRegistration } from "./abstractions.js";

export interface IRootRequestContainer {
    /** A child of the root with what a request has, the project's extensions included. */
    readonly container: Container;
    /**
     * Why registering a request's services failed, if it did: the container then has what was
     * registered before the failure. Each reader decides what that means for it.
     */
    readonly registrationError?: unknown;
}

const built = new WeakMap<Container, Promise<IRootRequestContainer>>();

/**
 * A throwaway child of the root with a request's registration (`ApiRequestRegistration`), for what
 * the root needs from extensions, which register per request: the CORS allowed headers, and the
 * SQL connections' error handlers. Built once per root, on the first call, and shared by every
 * later one, so a cold start registers a request's services once. It is never used for a request.
 *
 * It has no tenant and no identity, so what is resolved from it must depend on neither. Registration
 * is lazy: a child resolves the root's services when asked, so the root may keep registering after
 * it is built. Call it once `ApiRequestRegistration` and the storage are registered in the root.
 */
export const getRootRequestContainer = (root: Container): Promise<IRootRequestContainer> => {
    let result = built.get(root);
    if (!result) {
        result = build(root);
        built.set(root, result);
    }
    return result;
};

const build = async (root: Container): Promise<IRootRequestContainer> => {
    const container = root.createChildContainer();
    try {
        await root.resolve(ApiRequestRegistration).register(container);
        return { container };
    } catch (registrationError) {
        return { container, registrationError };
    }
};
