import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { PackageCache } from "../src/PackageCache";

describe("PackageCache", () => {
    let root: string;
    let buildFolder: string;
    let cache: PackageCache;

    const write = (name: string, content: string, mode = 0o644) => {
        const filePath = path.join(buildFolder, name);
        const folder = path.dirname(filePath);
        fs.mkdirSync(folder, { recursive: true });
        fs.writeFileSync(filePath, content, { mode });
    };

    beforeEach(() => {
        const prefix = path.join(os.tmpdir(), "package-cache-");
        root = fs.mkdtempSync(prefix);
        buildFolder = path.join(root, "dist");
        cache = new PackageCache({
            buildFolder,
            cacheFolder: path.join(root, "cache", "@webiny", "test"),
            hashFile: path.join(root, "cache", "@webiny", "test.hash"),
            fingerprintFile: path.join(root, "cache", "@webiny", "test.fingerprint")
        });

        write("index.js", "built");
        write("nested/bin.js", "bin", 0o755);
    });

    afterEach(() => {
        fs.rmSync(root, { recursive: true, force: true });
    });

    it("matches the build folder only while its content is the same", async () => {
        expect(await cache.matchesBuildFolder()).toBe(false);

        await cache.save();
        expect(await cache.matchesBuildFolder()).toBe(true);

        write("index.js", "edited");
        expect(await cache.matchesBuildFolder()).toBe(false);
    });

    it("matches after the timestamps change but the content does not", async () => {
        await cache.save();
        write("index.js", "built");

        expect(await cache.matchesBuildFolder()).toBe(true);
        expect(await cache.matchesBuildFolder()).toBe(true);
    });

    it("notices an edit that keeps the file size and the modified time", async () => {
        await cache.save();
        const indexPath = path.join(buildFolder, "index.js");
        const { atime, mtime } = fs.statSync(indexPath);

        write("index.js", "BUILT");
        fs.utimesSync(indexPath, atime, mtime);

        expect(await cache.matchesBuildFolder()).toBe(false);
    });

    it("notices a deleted file", async () => {
        await cache.save();
        const binPath = path.join(buildFolder, "nested/bin.js");
        fs.rmSync(binPath);

        expect(await cache.matchesBuildFolder()).toBe(false);
    });

    it("does not throw when a file is deleted during the check", async () => {
        await cache.save();
        const indexPath = path.join(buildFolder, "index.js");
        const lstat = fs.lstatSync;
        const spy = vi.spyOn(fs, "lstatSync").mockImplementation(((filePath: string) => {
            spy.mockRestore();
            fs.unlinkSync(indexPath);
            return lstat(filePath);
        }) as typeof fs.lstatSync);

        expect(await cache.matchesBuildFolder()).toBe(false);
        expect(fs.existsSync(indexPath)).toBe(false);
    });

    it("removes files that are not in the cache when it restores", async () => {
        await cache.save();
        write("index.js", "edited");
        write("stale.js", "stale");

        await cache.restore();

        const files = fs.readdirSync(buildFolder);
        const indexPath = path.join(buildFolder, "index.js");
        const content = fs.readFileSync(indexPath, "utf8");

        expect(files.sort()).toEqual(["index.js", "nested"]);
        expect(content).toBe("built");
        expect(await cache.matchesBuildFolder()).toBe(true);
    });

    it("keeps the build folder itself and the file permissions when it restores", async () => {
        await cache.save();
        const before = fs.statSync(buildFolder);

        await cache.restore();

        const after = fs.statSync(buildFolder);
        const binPath = path.join(buildFolder, "nested/bin.js");
        const bin = fs.statSync(binPath);

        expect(after.ino).toBe(before.ino);
        expect(bin.mode & 0o777).toBe(0o755);
    });
});
