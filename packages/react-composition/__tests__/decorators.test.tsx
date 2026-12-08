import { describe } from "vitest";
import { it } from "vitest";
import React from "react";
import { makeDecoratable } from "~/index";
import { withDecoratorFactory } from "~/index";

interface BaseComponentProps {
    name?: string;
    color?: string;
}

describe("Built-in decorator factory", () => {
    it("with external augmentation", async () => {
        const BaseComponent = makeDecoratable("BaseComponent", ({}: BaseComponentProps) => {
            return <span>BaseComponent</span>;
        });

        const WithDefaultDecorator = withDecoratorFactory<{ name: string }>()(BaseComponent);

        const GenericComponentDecorator = WithDefaultDecorator.createDecorator(Original => {
            return function GenericComponentDecorator(props) {
                return <Original {...props} />;
            };
        });
        // @ts-expect-error
        <GenericComponentDecorator name={"*"} />;

        const FinalComponent = withDecoratorFactory<{ modelIds?: string[] }>()(BaseComponent);

        const CustomComponentDecorator = FinalComponent.createDecorator(Original => {
            return function CustomComponentDecorator(props) {
                return <Original {...props} />;
            };
        });
        // @ts-expect-error
        <CustomComponentDecorator modelIds={["model1"]} />;
    });

    it("with built-in augmentation", async () => {
        const WithDefaultDecorator = withDecoratorFactory<{ name: string }>()(
            makeDecoratable("BaseComponent", ({}: BaseComponentProps) => {
                return <span>BaseComponent</span>;
            })
        );

        const GenericComponentDecorator = WithDefaultDecorator.createDecorator(Original => {
            return function GenericComponentDecorator(props) {
                return <Original {...props} />;
            };
        });
        // @ts-expect-error
        <GenericComponentDecorator name={"123"} />;

        const FinalComponent = withDecoratorFactory<{ modelIds?: string[] }>()(
            WithDefaultDecorator
        );

        const CustomComponentDecorator = FinalComponent.createDecorator(Original => {
            return function CustomComponentDecorator(props) {
                return <Original {...props} />;
            };
        });

        // @ts-expect-error
        <CustomComponentDecorator modelIds={["*"]} />;
    });
});
