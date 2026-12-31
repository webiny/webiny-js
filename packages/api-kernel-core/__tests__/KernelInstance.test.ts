import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Kernel } from "~/features/kernel/Kernel.js";
import { KernelInstance } from "~/features/kernel/KernelInstance.js";

const getRoot = () => {
    const app = Kernel.init({ root: () => {} });
    return app.getRootContainer();
};

describe("KernelInstance", () => {
    it("is one object for every container of a kernel", async () => {
        const root = await getRoot();
        const first = root.createChildContainer().resolve(KernelInstance);
        const second = root.createChildContainer().resolve(KernelInstance);

        expect(first).toBe(root.resolve(KernelInstance));
        expect(second).toBe(first);
    });

    it("is another object in another kernel", async () => {
        const root = await getRoot();
        const otherRoot = await getRoot();

        expect(otherRoot.resolve(KernelInstance)).not.toBe(root.resolve(KernelInstance));
    });
});
