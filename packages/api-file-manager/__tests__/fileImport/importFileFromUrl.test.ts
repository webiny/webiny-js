import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { FileBeforeCreateEventHandler } from "~/features/file/CreateFile/index.js";
import { FileImportFeature } from "~/features/fileImport/feature.js";
import { createImportStore } from "./helpers.js";
import { createNetwork } from "./helpers.js";
import { useImportHandler } from "./helpers.js";

const servingHero = () => {
    const network = createNetwork();
    network.hosts.set("cdn.example.com", ["93.184.216.34"]);
    network.responses.set("https://cdn.example.com/images/hero.png", {
        contentType: "image/png",
        chunks: [Buffer.from("PNG-BYTES")]
    });
    return network;
};

describe("importFileFromUrl and getFileImport", () => {
    it("imports a file as the user who asked, and getFileImport returns it", async () => {
        const store = createImportStore();
        const { callTool, getFile, updateSettings } = useImportHandler({
            network: servingHero(),
            store
        });
        await updateSettings({ data: { srcPrefix: "https://files.example.com/" } });

        const started = await callTool("importFileFromUrl", {
            url: "https://cdn.example.com/images/hero.png",
            folderId: "folder-1"
        });

        expect(started.error).toBeUndefined();
        expect(started.data).toEqual({ id: expect.any(String), status: "done" });

        const polled = await callTool("getFileImport", { id: started.data.id });
        expect(polled.data).toEqual({
            id: started.data.id,
            status: "done",
            file: {
                id: expect.any(String),
                name: "hero.png",
                type: "image/png",
                size: Buffer.byteLength("PNG-BYTES"),
                url: expect.stringMatching(/^https:\/\/files\.example\.com\/.+\/hero\.png$/)
            }
        });

        const [response] = await getFile({ id: polled.data.file.id }, [
            "location { folderId }",
            "createdBy { id }"
        ]);
        expect(response.data.fileManager.getFile.data).toMatchObject({
            name: "hero.png",
            location: { folderId: "folder-1" },
            createdBy: { id: "12345678" }
        });
    });

    it("stores the file under the name asked for, typed by its extension when the server doesn't say", async () => {
        const network = createNetwork();
        network.hosts.set("cdn.example.com", ["93.184.216.34"]);
        network.responses.set("https://cdn.example.com/download?id=7", {
            contentType: "application/octet-stream",
            chunks: [Buffer.from("<svg/>")]
        });
        const { callTool } = useImportHandler({ network, store: createImportStore() });

        const started = await callTool("importFileFromUrl", {
            url: "https://cdn.example.com/download?id=7",
            name: "logo.svg"
        });
        const polled = await callTool("getFileImport", { id: started.data.id });

        expect(polled.data.file).toMatchObject({ name: "logo.svg", type: "image/svg+xml" });
    });

    it("reports a failed import with the reason, and stores nothing", async () => {
        const network = createNetwork();
        network.hosts.set("internal.example.com", ["10.0.0.8"]);
        const { callTool, listFiles } = useImportHandler({ network, store: createImportStore() });

        const started = await callTool("importFileFromUrl", {
            url: "https://internal.example.com/secret.png"
        });
        const polled = await callTool("getFileImport", { id: started.data.id });

        expect(polled.data).toEqual({
            id: started.data.id,
            status: "failed",
            error: expect.stringContaining("private or local network address")
        });
        const [files] = await listFiles();
        expect(files.data.fileManager.listFiles.data).toEqual([]);
    });

    it("refuses a URL that isn't https before starting anything", async () => {
        const store = createImportStore();
        const { callTool } = useImportHandler({ network: servingHero(), store });

        const result = await callTool("importFileFromUrl", {
            url: "http://cdn.example.com/images/hero.png"
        });

        expect(result.error).toContain("only https:// URLs");
        expect(store.tasks.size).toBe(0);
    });

    it("is running until the task has run", async () => {
        const store = createImportStore();
        store.runTasks = false;
        const { callTool } = useImportHandler({ network: servingHero(), store });

        const started = await callTool("importFileFromUrl", {
            url: "https://cdn.example.com/images/hero.png"
        });
        const polled = await callTool("getFileImport", { id: started.data.id });

        expect(started.data.status).toBe("running");
        expect(polled.data).toEqual({ id: started.data.id, status: "running" });
    });

    it("doesn't show one user's import to another", async () => {
        const store = createImportStore();
        const network = servingHero();
        const ada = useImportHandler({ network, store });
        const grace = useImportHandler({
            network,
            store,
            identity: { id: "grace", type: "admin", displayName: "Grace Hopper" }
        });

        const started = await ada.callTool("importFileFromUrl", {
            url: "https://cdn.example.com/images/hero.png"
        });
        const polled = await grace.callTool("getFileImport", { id: started.data.id });
        const unknown = await ada.callTool("getFileImport", { id: "no-such-import" });

        expect(polled.error).toContain(`There is no file import with ID "${started.data.id}"`);
        expect(unknown.error).toContain("There is no file import");
    });

    it("lets a user have at most 5 imports running", async () => {
        const store = createImportStore();
        store.runTasks = false;
        const network = servingHero();
        const ada = useImportHandler({ network, store });
        const grace = useImportHandler({
            network,
            store,
            identity: { id: "grace", type: "admin", displayName: "Grace Hopper" }
        });
        const url = "https://cdn.example.com/images/hero.png";

        for (let started = 0; started < 5; started++) {
            const result = await ada.callTool("importFileFromUrl", { url });
            expect(result.error).toBeUndefined();
        }
        const sixth = await ada.callTool("importFileFromUrl", { url });
        const someoneElse = await grace.callTool("importFileFromUrl", { url });

        expect(sixth.error).toContain("You already have 5 file imports running");
        expect(someoneElse.error).toBeUndefined();
    });

    it("refuses a user who can't create files", async () => {
        const store = createImportStore();
        const { callTool } = useImportHandler({
            network: servingHero(),
            store,
            permissions: [{ name: "fm.file", rwd: "r" }]
        });

        const result = await callTool("importFileFromUrl", {
            url: "https://cdn.example.com/images/hero.png"
        });

        expect(result.error).toContain("Not authorized");
        expect(store.tasks.size).toBe(0);
    });

    it("stores the file with the importer's own permissions, though tasks run with authorization off", async () => {
        // What a folder-level rule on upload would read: the permission the store step is given.
        const seen: Array<SecurityPermission | null> = [];
        class RecordPermission implements FileBeforeCreateEventHandler.Interface {
            constructor(private identityContext: IdentityContext.Interface) {}

            async handle() {
                seen.push(await this.identityContext.getPermission("fm.file"));
            }
        }
        const registerHook = (container: Container) => {
            container.register(
                FileBeforeCreateEventHandler.createImplementation({
                    implementation: RecordPermission,
                    dependencies: [IdentityContext]
                })
            );
        };
        const { callTool } = useImportHandler({
            network: servingHero(),
            store: createImportStore(),
            permissions: [{ name: "fm.file", rwd: "rw" }],
            plugins: [registerHook]
        });

        const started = await callTool("importFileFromUrl", {
            url: "https://cdn.example.com/images/hero.png",
            folderId: "folder-1"
        });
        const polled = await callTool("getFileImport", { id: started.data.id });

        expect(polled.data.status).toBe("done");
        expect(seen).toEqual([{ name: "fm.file", rwd: "rw" }]);
    });

    it("offers both tools to the assistant and over MCP, and only the import writes", () => {
        const container = new Container();
        FileImportFeature.register(container);

        const tools = container.resolveAll(AiSdkToolDefinition);
        const byName = new Map(tools.map(tool => [tool.name, tool]));

        expect(byName.get("importFileFromUrl")?.availableIn).toBeUndefined();
        expect(byName.get("importFileFromUrl")?.annotations).toEqual({
            readOnlyHint: false,
            openWorldHint: true
        });
        expect(byName.get("getFileImport")?.availableIn).toBeUndefined();
        expect(byName.get("getFileImport")?.annotations).toEqual({
            readOnlyHint: true,
            idempotentHint: true
        });
    });
});
