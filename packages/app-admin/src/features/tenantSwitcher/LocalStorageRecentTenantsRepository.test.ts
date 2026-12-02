import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { LocalStorage } from "@webiny/app/features/localStorage";
import { IdentityContext } from "~/features/security/IdentityContext/abstractions.js";
import { Identity } from "~/domain/Identity.js";
import { RecentTenantsRepository } from "./abstractions.js";
import { LocalStorageRecentTenantsRepository } from "./LocalStorageRecentTenantsRepository.js";

// One browser's local storage, shared by every repository a test creates.
const createStore = () => {
    return new Map<string, unknown>();
};

const signedIn = (id: string) => {
    return Identity.createAuthenticated({
        id,
        displayName: id,
        type: "admin",
        permissions: [],
        currentTenant: { id: "root", name: "Root" },
        defaultTenant: { id: "root", name: "Root" },
        tenants: [{ id: "root", name: "Root" }]
    } as any);
};

const createRepository = (store = createStore(), identity: Identity = signedIn("user")) => {
    const container = new Container();
    container.registerInstance(LocalStorage, {
        get: <T>(key: string) => store.get(key) as T | undefined,
        set: <T>(key: string, value: T) => {
            store.set(key, value);
        },
        remove: (key: string) => {
            store.delete(key);
        },
        clear: () => store.clear(),
        keys: () => [...store.keys()]
    });
    container.registerInstance(IdentityContext, { getIdentity: () => identity } as any);
    container.register(LocalStorageRecentTenantsRepository).inSingletonScope();

    return container.resolve(RecentTenantsRepository);
};

const tenant = (id: string) => {
    return { id, name: `Tenant ${id}`, logo: null };
};

describe("LocalStorageRecentTenantsRepository", () => {
    it("lists nothing before the first switch", () => {
        const repository = createRepository();

        expect(repository.list()).toEqual([]);
    });

    it("puts the latest tenant first, once", () => {
        const repository = createRepository();

        repository.remember(tenant("a"));
        repository.remember(tenant("b"));
        repository.remember(tenant("a"));

        expect(repository.list().map(recent => recent.id)).toEqual(["a", "b"]);
    });

    it("keeps five", () => {
        const repository = createRepository();

        for (const id of ["a", "b", "c", "d", "e", "f"]) {
            repository.remember(tenant(id));
        }

        expect(repository.list().map(recent => recent.id)).toEqual(["f", "e", "d", "c", "b"]);
    });

    it("never stores Root", () => {
        const repository = createRepository();

        repository.remember(tenant("root"));

        expect(repository.list()).toEqual([]);
    });

    it("keeps each user's recent tenants apart on a shared browser", () => {
        const store = createStore();
        const alice = createRepository(store, signedIn("alice"));
        const bob = createRepository(store, signedIn("bob"));

        alice.remember(tenant("a"));

        expect(bob.list()).toEqual([]);
        expect(
            createRepository(store, signedIn("alice"))
                .list()
                .map(r => r.id)
        ).toEqual(["a"]);
    });

    it("stores nothing before sign-in", () => {
        const store = createStore();
        const repository = createRepository(store, Identity.createAnonymous());

        repository.remember(tenant("a"));

        expect(repository.list()).toEqual([]);
        expect(store.size).toBe(0);
    });
});
