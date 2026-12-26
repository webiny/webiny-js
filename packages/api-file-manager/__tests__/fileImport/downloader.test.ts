import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { FileImportUrl } from "~/domain/fileImport/FileImportUrl.js";
import { RemoteFileDownloader } from "~/features/fileImport/download/abstractions.js";
import { HttpsRemoteFileDownloader } from "~/features/fileImport/download/HttpsRemoteFileDownloader.js";
import { createNetwork } from "./helpers.js";

const MB = 1024 * 1024;

const setup = () => {
    const network = createNetwork();
    const container = new Container();
    network.register(container);
    container.register(HttpsRemoteFileDownloader);
    const downloader = container.resolve(RemoteFileDownloader);

    const download = (raw: string, options: { maxBytes?: number; timeoutMs?: number } = {}) => {
        const url = FileImportUrl.parse(raw);
        if (url.isFail()) {
            throw url.error;
        }
        return downloader.download({
            url: url.value,
            maxBytes: options.maxBytes ?? 10 * MB,
            timeoutMs: options.timeoutMs ?? 5000
        });
    };

    return { network, download };
};

describe("Downloading a file for an import", () => {
    it("downloads a file from a public host, connecting to the address it checked", async () => {
        const { network, download } = setup();
        network.hosts.set("cdn.example.com", ["93.184.216.34"]);
        network.responses.set("https://cdn.example.com/images/hero.png", {
            contentType: "image/png",
            chunks: [Buffer.from("PNG"), Buffer.from("DATA")]
        });

        const result = await download("https://cdn.example.com/images/hero.png");

        expect(result.isOk()).toBe(true);
        const file = result.value;
        expect(file.contents.toString()).toBe("PNGDATA");
        expect(file.resolveName(undefined)).toBe("hero.png");
        expect(file.resolveType("hero.png")).toBe("image/png");
        expect(network.connections).toEqual([
            { url: "https://cdn.example.com/images/hero.png", address: "93.184.216.34" }
        ]);
    });

    it.each([
        ["loopback", "https://127.0.0.1/file.png"],
        ["a private network", "https://10.1.2.3/file.png"],
        ["the instance metadata service", "https://169.254.169.254/latest/meta-data"],
        ["IPv6 loopback", "https://[::1]/file.png"],
        ["an IPv4-mapped private address", "https://[::ffff:192.168.0.1]/file.png"],
        ["an IPv6 unique local address", "https://[fd00::1]/file.png"]
    ])("refuses a URL whose host is %s, without connecting", async (_label, url) => {
        const { network, download } = setup();

        const result = await download(url);

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("FileManager/FileImport/PrivateAddress");
        expect(network.connections).toEqual([]);
    });

    it("refuses a host that resolves to a private address, even next to a public one", async () => {
        const { network, download } = setup();
        network.hosts.set("rebind.example.com", ["93.184.216.34", "10.0.0.5"]);
        network.responses.set("https://rebind.example.com/file.png", { chunks: [] });

        const result = await download("https://rebind.example.com/file.png");

        expect(result.error?.code).toBe("FileManager/FileImport/PrivateAddress");
        expect(network.connections).toEqual([]);
    });

    it("refuses a redirect to a private address", async () => {
        const { network, download } = setup();
        network.hosts.set("cdn.example.com", ["93.184.216.34"]);
        network.hosts.set("internal.example.com", ["192.168.1.10"]);
        network.responses.set("https://cdn.example.com/file.png", {
            status: 302,
            location: "https://internal.example.com/secret.png"
        });

        const result = await download("https://cdn.example.com/file.png");

        expect(result.error?.code).toBe("FileManager/FileImport/PrivateAddress");
        expect(network.connections.map(connection => connection.url)).toEqual([
            "https://cdn.example.com/file.png"
        ]);
    });

    it("follows a relative redirect and names the file after where it ended", async () => {
        const { network, download } = setup();
        network.hosts.set("cdn.example.com", ["93.184.216.34"]);
        network.responses.set("https://cdn.example.com/latest", {
            status: 301,
            location: "/files/report-2026.pdf"
        });
        network.responses.set("https://cdn.example.com/files/report-2026.pdf", {
            contentType: "application/pdf",
            chunks: [Buffer.from("%PDF")]
        });

        const result = await download("https://cdn.example.com/latest");

        expect(result.value.resolveName(undefined)).toBe("report-2026.pdf");
        expect(result.value.finalUrl).toBe("https://cdn.example.com/files/report-2026.pdf");
    });

    it("refuses a redirect to http", async () => {
        const { network, download } = setup();
        network.hosts.set("cdn.example.com", ["93.184.216.34"]);
        network.responses.set("https://cdn.example.com/file.png", {
            status: 302,
            location: "http://cdn.example.com/file.png"
        });

        const result = await download("https://cdn.example.com/file.png");

        expect(result.error?.code).toBe("FileManager/FileImport/InvalidUrl");
    });

    it("gives up after 5 redirects", async () => {
        const { network, download } = setup();
        network.hosts.set("loop.example.com", ["93.184.216.34"]);
        for (let hop = 0; hop < 10; hop++) {
            network.responses.set(`https://loop.example.com/${hop}`, {
                status: 302,
                location: `/${hop + 1}`
            });
        }

        const result = await download("https://loop.example.com/0");

        expect(result.error?.code).toBe("FileManager/FileImport/TooManyRedirects");
        // The first request and 5 redirects.
        expect(network.connections).toHaveLength(6);
    });

    it("refuses a file whose Content-Length is over the limit", async () => {
        const { network, download } = setup();
        network.hosts.set("cdn.example.com", ["93.184.216.34"]);
        network.responses.set("https://cdn.example.com/big.zip", {
            contentLength: 20 * MB,
            chunks: [Buffer.from("x")]
        });

        const result = await download("https://cdn.example.com/big.zip", { maxBytes: 10 * MB });

        expect(result.error?.code).toBe("FileManager/FileImport/TooLarge");
    });

    it("stops reading a file that turns out to be over the limit", async () => {
        const { network, download } = setup();
        network.hosts.set("cdn.example.com", ["93.184.216.34"]);
        network.responses.set("https://cdn.example.com/stream", {
            // No Content-Length: only reading tells.
            contentLength: null,
            chunks: [Buffer.alloc(600), Buffer.alloc(600)]
        });

        const result = await download("https://cdn.example.com/stream", { maxBytes: 1000 });

        expect(result.error?.code).toBe("FileManager/FileImport/TooLarge");
    });

    it("reads a file with no Content-Length", async () => {
        const { network, download } = setup();
        network.hosts.set("cdn.example.com", ["93.184.216.34"]);
        network.responses.set("https://cdn.example.com/stream.txt", {
            contentLength: null,
            chunks: [Buffer.from("one "), Buffer.from("two")]
        });

        const result = await download("https://cdn.example.com/stream.txt");

        expect(result.value?.contents.toString()).toBe("one two");
    });

    it.each([
        ["shorter", 10],
        ["longer", 4]
    ])("fails when the body is %s than its Content-Length", async (_label, contentLength) => {
        const { network, download } = setup();
        network.hosts.set("cdn.example.com", ["93.184.216.34"]);
        network.responses.set("https://cdn.example.com/file.txt", {
            contentLength,
            chunks: [Buffer.from("abc"), Buffer.from("def")]
        });

        const result = await download("https://cdn.example.com/file.txt");

        expect(result.error?.code).toBe("FileManager/FileImport/NetworkError");
    });

    it("gives up when the download takes too long", async () => {
        const { network, download } = setup();
        network.hosts.set("slow.example.com", ["93.184.216.34"]);
        network.responses.set("https://slow.example.com/file.png", { hang: true });

        const result = await download("https://slow.example.com/file.png", { timeoutMs: 50 });

        expect(result.error?.code).toBe("FileManager/FileImport/Timeout");
    });

    it("reports a status other than 200", async () => {
        const { network, download } = setup();
        network.hosts.set("cdn.example.com", ["93.184.216.34"]);
        network.responses.set("https://cdn.example.com/missing.png", { status: 404 });

        const result = await download("https://cdn.example.com/missing.png");

        expect(result.error?.code).toBe("FileManager/FileImport/HttpStatus");
        expect(result.error?.message).toContain("404");
    });

    it("reports a host that doesn't resolve", async () => {
        const { download } = setup();

        const result = await download("https://nowhere.example.com/file.png");

        expect(result.error?.code).toBe("FileManager/FileImport/NetworkError");
        expect(result.error?.message).toContain("ENOTFOUND");
    });
});
