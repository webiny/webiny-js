import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Link } from "./Link.js";
import { Text } from "~/Text/index.js";
import { AdminUiProvider } from "~/AdminUiProvider/index.js";
import { LinkComponentProps } from "~/Link/LinkComponent.js";

const NoopLinkComponent = ({ to, ...props }: LinkComponentProps) => {
    return (
        <a
            href={to}
            {...props}
            onClick={e => {
                e.preventDefault();
            }}
        />
    );
};

const meta: Meta<typeof Link> = {
    title: "Components/Link",
    component: Link,
    decorators: [
        (Story: React.ComponentType) => (
            <AdminUiProvider linkComponent={NoopLinkComponent}>
                <Story />
            </AdminUiProvider>
        )
    ],
    argTypes: {
        size: { control: "select", options: ["sm", "md", "lg", "xl"] },
        variant: { control: "select", options: ["primary", "secondary"] }
    }
};

export default meta;

type Story = StoryObj<typeof Link>;

export const Default: Story = {
    args: {
        to: "#",
        children:
            "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Fusce tempus tortor eu sapien interdum rhoncus."
    }
};

export const LinkXl: Story = {
    args: {
        size: "xl",
        to: "#",
        children:
            "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Fusce tempus tortor eu sapien interdum rhoncus."
    }
};

export const LinkLg: Story = {
    args: {
        size: "lg",
        to: "#",
        children:
            "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Fusce tempus tortor eu sapien interdum rhoncus."
    }
};

export const LinkMd: Story = {
    args: {
        size: "md",
        to: "#",
        children:
            "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Fusce tempus tortor eu sapien interdum rhoncus."
    }
};

export const LinkSm: Story = {
    args: {
        size: "sm",
        to: "#",
        children:
            "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Fusce tempus tortor eu sapien interdum rhoncus."
    }
};

export const InheritedSize: Story = {
    name: "Link with inherited size",
    render: linkProps => {
        return (
            <Text>
                <Text size="lg">
                    Size of this text is set to large, so,&nbsp;
                    <Link {...linkProps}>this link&apos;s</Link> size is also automatically set to
                    large.
                </Text>
            </Text>
        );
    },
    args: {
        to: "#",
        children:
            "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Fusce tempus tortor eu sapien interdum rhoncus."
    }
};

export const WithUnderline: Story = {
    args: {
        underline: true,
        to: "#",
        children:
            "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Fusce tempus tortor eu sapien interdum rhoncus."
    }
};

export const PrimaryNegative: Story = {
    decorators: [
        Story => (
            <div className="bg-[#25292e] p-[300px] rounded-[5px] text-neutral-dimmed">
                <Story />
            </div>
        )
    ],
    render: args => {
        return (
            <Text>
                Lorem <Link {...args}>ipsum dolor sit amet</Link>, consectetur adipiscing elit.
                Fusce tempus tortor eu sapien interdum rhoncus.
            </Text>
        );
    },
    args: {
        ...Default.args,
        variant: "primary-negative"
    }
};

export const SecondaryNegative: Story = {
    decorators: [
        Story => (
            <div className="bg-[#25292e] p-[300px] rounded-[5px] text-neutral-dimmed">
                <Story />
            </div>
        )
    ],
    render: args => {
        return (
            <Text>
                Lorem <Link {...args}>ipsum dolor sit amet</Link>, consectetur adipiscing elit.
                Fusce tempus tortor eu sapien interdum rhoncus.
            </Text>
        );
    },
    args: {
        ...Default.args,
        variant: "secondary-negative"
    }
};

export const Documentation: Story = {
    args: {
        to: "#",
        variant: "primary",
        size: "md",
        underline: false,
        disabled: false,
        children: "This is a link"
    },
    argTypes: {
        to: {
            description:
                "The URL or path the link points to. If it’s a relative path, you can pass it as-is—it will automatically resolve based on the parent route. For a full URL, be sure to pass the complete address starting with `https://...`",
            control: "text",
            table: { defaultValue: { summary: "#" } }
        },
        variant: {
            description: "Visual style of the link",
            control: "select",
            options: ["primary", "secondary", "primary-negative", "secondary-negative"],
            table: { defaultValue: { summary: "primary" } }
        },
        size: {
            description: "Size of the link text",
            control: "select",
            options: ["inherit", "sm", "md", "lg", "xl"],
            table: { defaultValue: { summary: "inherit" } }
        },
        underline: {
            description: "Whether the link should be underlined by default",
            control: "boolean",
            table: { defaultValue: { summary: "false" } }
        },
        disabled: {
            description: "Whether the link is disabled",
            control: "boolean",
            table: { defaultValue: { summary: "false" } }
        },
        children: {
            description: "The content of the link. It can be any valid React node.",
            control: "text",
            table: { defaultValue: { summary: "This is a link" } }
        }
    }
};
