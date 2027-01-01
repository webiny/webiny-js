import { afterAll } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { createWorkers } from "./support/createWorkers.js";
import type { TestWorkers } from "./support/createWorkers.js";
import { CREATE_ENTRY } from "./support/queries.js";
import { CREATE_GROUP } from "./support/queries.js";
import { CREATE_MODEL } from "./support/queries.js";
import { INSTALL } from "./support/queries.js";
import { LIST_ENTRIES } from "./support/queries.js";
import { LOGIN } from "./support/queries.js";
import { PUBLISH_ENTRY } from "./support/queries.js";

const admin = {
    firstName: "Test",
    lastName: "Admin",
    email: "test-admin@example.com",
    password: "test-admin-password"
};

const CHANGES_SCHEMA = /^\s*(create|alter|drop|comment)\s/i;

describe("the API's Workers on Cloudflare", () => {
    let workers: TestWorkers;

    beforeAll(async () => {
        workers = await createWorkers();
    });

    afterAll(async () => {
        await workers.close();
    });

    it("answers 404 to a setup call without the token", async () => {
        const withoutToken = await workers.callSetup("/database", undefined, null);
        const withWrongToken = await workers.callSetup("/database", undefined, "wrong");

        expect([withoutToken.status, withWrongToken.status]).toEqual([404, 404]);
        expect(workers.queries).toEqual([]);
    });

    it("creates the schema in an empty database, and nothing on a second run", async () => {
        const first = await workers.callSetup("/database");
        expect(first.status).toBe(200);
        expect(workers.queries.some(sql => CHANGES_SCHEMA.test(sql))).toBe(true);

        const tables = await workers.countTables();
        const second = await workers.callSetup("/database");
        expect(second.status).toBe(200);
        expect(await workers.countTables()).toBe(tables);
    });

    it("sends no query when an object starts, and no schema change on its first request", async () => {
        workers.queries.length = 0;
        const object = workers.objects.getByName("fresh");
        await object.alarm();
        expect(workers.queries).toEqual([]);

        // Answered before any tenant is loaded, but only once the whole API is built.
        const preflight = await workers.send("/graphql", { method: "OPTIONS" }, ["fresh"]);
        expect(preflight.status).toBe(204);
        expect(workers.queries).toEqual([]);
    });

    it("installs, logs in, creates and publishes through the router", async () => {
        workers.queries.length = 0;
        const installed = await workers.graphql(INSTALL, {
            installationInput: [{ app: "SelfHostedAuth", data: admin }]
        });
        expect(installed.body.data.system.installSystem).toEqual({ data: true, error: null });

        const { email, password } = admin;
        const loggedIn = await workers.graphql(LOGIN, { email, password });
        const { token } = loggedIn.body.data.selfHostedAuthLogin.data;

        const manage = (query: string, data: Record<string, unknown>) => {
            return workers.graphql(query, data, token, "/cms/manage");
        };
        const group = await manage(CREATE_GROUP, {
            data: { name: "Notes", slug: "notes", icon: { type: "emoji", name: "x", value: "x" } }
        });
        const model = await manage(CREATE_MODEL, {
            data: {
                name: "Note",
                modelId: "note",
                singularApiName: "Note",
                pluralApiName: "Notes",
                group: group.body.data.createContentModelGroup.data.slug,
                fields: [{ id: "title", fieldId: "title", type: "text", label: "Title" }],
                layout: [["title"]]
            }
        });
        expect(model.body.data.createContentModel.error).toBeNull();

        const entry = await manage(CREATE_ENTRY, { data: { values: { title: "First" } } });
        expect(entry.body.data.createNote.error).toBeNull();

        const { id } = entry.body.data.createNote.data;
        const published = await manage(PUBLISH_ENTRY, { revision: id });
        expect(published.body.data.publishNote.error).toBeNull();

        const listed = await manage(LIST_ENTRIES, {});
        expect(listed.body.data.listNotes.data).toEqual([{ values: { title: "First" } }]);

        const changedSchema = workers.queries.filter(sql => CHANGES_SCHEMA.test(sql));
        expect(changedSchema).toEqual([]);
    });

    it("tells the deploy why the objects couldn't be measured", async () => {
        const object = workers.objects.getByName("broken");
        vi.spyOn(object, "measureDatabaseDistance").mockRejectedValue(new Error("No secret."));
        const getByName = vi.spyOn(workers.objects, "getByName").mockReturnValue(object);
        const response = await workers.callSetup("/objects", { current: [] });
        getByName.mockRestore();

        expect(response.status).toBe(500);
        const { message } = await response.json();
        expect(message).toBe("Only 0 of 3 API objects could reach the database. No secret.");
    });

    it("picks the objects, and keeps them on the next deploy", async () => {
        const first = await workers.callSetup("/objects", { current: [] });
        const { objects } = await first.json();
        expect(objects).toHaveLength(3);

        const second = await workers.callSetup("/objects", { current: objects });
        const kept = (await second.json()).objects;
        expect([...kept].sort()).toEqual([...objects].sort());

        const alarms = objects.map((name: string) => workers.objects.storages.get(name)?.alarmAt);
        expect(alarms.every(Boolean)).toBe(true);
    });
});
