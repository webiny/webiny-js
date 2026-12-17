import type { Container } from "@webiny/di";
import { CmsEntryTargetReader } from "~/api/features/target/CmsEntryTargetReader/index.js";

class ThrowingTargetReader implements CmsEntryTargetReader.Interface {
    public constructor(private decoratee: CmsEntryTargetReader.Interface) {}

    public async read(): Promise<CmsEntryTargetReader.Target | null> {
        throw new Error("Storage is down.");
    }

    public async readMany(): Promise<CmsEntryTargetReader.Target[]> {
        throw new Error("Storage is down.");
    }
}

class MalformedModelTargetReader implements CmsEntryTargetReader.Interface {
    public constructor(private decoratee: CmsEntryTargetReader.Interface) {}

    public async read(
        params: CmsEntryTargetReader.Params
    ): Promise<CmsEntryTargetReader.Target | null> {
        const target = await this.decoratee.read(params);
        if (!target) {
            return null;
        }
        return { ...target, model: { ...target.model, fields: undefined as never } };
    }

    public async readMany(
        params: CmsEntryTargetReader.ManyParams
    ): Promise<CmsEntryTargetReader.Target[]> {
        return this.decoratee.readMany(params);
    }
}

export const malformedModelCmsEntryTargetReader = (container: Container) => {
    container.registerDecorator(
        CmsEntryTargetReader.createDecorator({
            decorator: MalformedModelTargetReader,
            dependencies: []
        })
    );
};

export const throwingCmsEntryTargetReader = (container: Container) => {
    container.registerDecorator(
        CmsEntryTargetReader.createDecorator({ decorator: ThrowingTargetReader, dependencies: [] })
    );
};
