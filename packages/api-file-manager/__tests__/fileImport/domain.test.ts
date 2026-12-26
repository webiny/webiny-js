import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { DownloadedFile } from "~/domain/fileImport/DownloadedFile.js";
import { FileImportLimits } from "~/domain/fileImport/FileImportLimits.js";
import { FileImportUrl } from "~/domain/fileImport/FileImportUrl.js";

const downloaded = (contentType: string | null, fileName: string | null) => {
    return DownloadedFile.from({
        contents: Buffer.from("x"),
        contentType,
        fileName,
        finalUrl: "https://cdn.example.com/x"
    });
};

describe("FileImportUrl", () => {
    it.each([
        ["http://cdn.example.com/a.png", "only https:// URLs"],
        ["ftp://cdn.example.com/a.png", "only https:// URLs"],
        ["https://user:secret@cdn.example.com/a.png", "user name or password"],
        ["not a url", "isn't a valid URL"],
        [`https://cdn.example.com/${"a".repeat(3000)}`, "longer than 2048"]
    ])("refuses %s", (raw, reason) => {
        const result = FileImportUrl.parse(raw);

        expect(result.error?.code).toBe("FileManager/FileImport/InvalidUrl");
        expect(result.error?.message).toContain(reason);
    });

    it("takes the file name from the last path segment, decoded", () => {
        const url = FileImportUrl.parse("https://cdn.example.com/images/summer%20sale.png?v=2");

        expect(url.value.fileName()).toBe("summer sale.png");
        expect(FileImportUrl.parse("https://cdn.example.com/").value.fileName()).toBeNull();
    });
});

describe("DownloadedFile", () => {
    it("takes the type from Content-Type, without its parameters", () => {
        const file = downloaded("Text/Plain; charset=utf-8", "notes.md");

        expect(file.resolveType("notes.md")).toBe("text/plain");
    });

    it("takes the type from the name when Content-Type is missing or only says bytes", () => {
        expect(downloaded(null, "logo.svg").resolveType("logo.svg")).toBe("image/svg+xml");
        expect(downloaded("application/octet-stream", "a.png").resolveType("a.png")).toBe(
            "image/png"
        );
    });

    it("names the file as asked, else after the URL, else a default", () => {
        expect(downloaded(null, "hero.png").resolveName("cover.png")).toBe("cover.png");
        expect(downloaded(null, "hero.png").resolveName("  ")).toBe("hero.png");
        expect(downloaded(null, null).resolveName(undefined)).toBe("imported-file");
    });
});

describe("FileImportLimits", () => {
    it("is the smaller of the upload limit and 100 MB", () => {
        expect(FileImportLimits.forUploadMaxFileSize(1000).maxBytes).toBe(1000);
        expect(FileImportLimits.forUploadMaxFileSize(10 ** 12).maxBytes).toBe(100 * 1024 * 1024);
        expect(FileImportLimits.forUploadMaxFileSize(undefined).maxBytes).toBe(100 * 1024 * 1024);
    });
});
