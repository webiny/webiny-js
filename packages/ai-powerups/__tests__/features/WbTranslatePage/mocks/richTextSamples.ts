/**
 * HTML an AI translation can return, with the editor state it must become. The states were recorded
 * with happy-dom, the parser used before linkedom, so stored content stays the same.
 */
export const richTextSamples: { name: string; html: string; state: Record<string, unknown> }[] = [
    {
        name: "a paragraph",
        html: "<p>Testing paragraph element</p>",
        state: {
            root: {
                children: [
                    {
                        children: [
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: "Testing paragraph element",
                                type: "text",
                                version: 1
                            }
                        ],
                        direction: null,
                        format: "",
                        indent: 0,
                        textFormat: 0,
                        textStyle: "",
                        type: "wby-paragraph",
                        version: 1
                    }
                ],
                direction: null,
                format: "",
                indent: 0,
                type: "root",
                version: 1
            }
        }
    },
    {
        name: "elements the editor has no node for",
        html: '<div class="_1z604">\n    <figure data-c="inline-image" class="_3kWNL">\n <button type="button" aria-label="Open Gallery"><span class="_1c">See all 37 photos</span></button></figure>\n</div>',
        state: {
            root: {
                children: [
                    {
                        children: [
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: "See all 37 photos",
                                type: "text",
                                version: 1
                            }
                        ],
                        direction: null,
                        format: "",
                        indent: 0,
                        textFormat: 0,
                        textStyle: "",
                        type: "wby-paragraph",
                        version: 1
                    }
                ],
                direction: null,
                format: "",
                indent: 0,
                type: "root",
                version: 1
            }
        }
    },
    {
        name: "text formats",
        html: "<p><u><em><strong>formatted text</strong></em></u> and <s>struck</s>, <sub>sub</sub><sup>sup</sup></p>",
        state: {
            root: {
                children: [
                    {
                        children: [
                            {
                                detail: 0,
                                format: 11,
                                mode: "normal",
                                style: "",
                                text: "formatted text",
                                type: "text",
                                version: 1
                            },
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: " and ",
                                type: "text",
                                version: 1
                            },
                            {
                                detail: 0,
                                format: 4,
                                mode: "normal",
                                style: "",
                                text: "struck",
                                type: "text",
                                version: 1
                            },
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: ", ",
                                type: "text",
                                version: 1
                            },
                            {
                                detail: 0,
                                format: 32,
                                mode: "normal",
                                style: "",
                                text: "sub",
                                type: "text",
                                version: 1
                            },
                            {
                                detail: 0,
                                format: 64,
                                mode: "normal",
                                style: "",
                                text: "sup",
                                type: "text",
                                version: 1
                            }
                        ],
                        direction: null,
                        format: "",
                        indent: 0,
                        textFormat: 11,
                        textStyle: "",
                        type: "wby-paragraph",
                        version: 1
                    }
                ],
                direction: null,
                format: "",
                indent: 0,
                type: "root",
                version: 1
            }
        }
    },
    {
        name: "headings",
        html: "<h1>Heading</h1><h4>Smaller</h4>",
        state: {
            root: {
                children: [
                    {
                        children: [
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: "Heading",
                                type: "text",
                                version: 1
                            }
                        ],
                        tag: "h1",
                        direction: null,
                        format: "",
                        indent: 0,
                        type: "wby-heading",
                        version: 1
                    },
                    {
                        children: [
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: "Smaller",
                                type: "text",
                                version: 1
                            }
                        ],
                        tag: "h4",
                        direction: null,
                        format: "",
                        indent: 0,
                        type: "wby-heading",
                        version: 1
                    }
                ],
                direction: null,
                format: "",
                indent: 0,
                type: "root",
                version: 1
            }
        }
    },
    {
        name: "a nested list",
        html: "<ul><li>list item 1</li><li>list item 2<ul><li>nested</li></ul></li></ul>",
        state: {
            root: {
                children: [
                    {
                        children: [
                            {
                                children: [
                                    {
                                        detail: 0,
                                        format: 0,
                                        mode: "normal",
                                        style: "",
                                        text: "list item 1",
                                        type: "text",
                                        version: 1
                                    }
                                ],
                                direction: null,
                                format: "",
                                indent: 0,
                                type: "wby-list-item",
                                version: 1,
                                value: 1
                            },
                            {
                                children: [
                                    {
                                        detail: 0,
                                        format: 0,
                                        mode: "normal",
                                        style: "",
                                        text: "list item 2",
                                        type: "text",
                                        version: 1
                                    }
                                ],
                                direction: null,
                                format: "",
                                indent: 0,
                                type: "wby-list-item",
                                version: 1,
                                value: 2
                            },
                            {
                                children: [
                                    {
                                        children: [
                                            {
                                                children: [
                                                    {
                                                        detail: 0,
                                                        format: 0,
                                                        mode: "normal",
                                                        style: "",
                                                        text: "nested",
                                                        type: "text",
                                                        version: 1
                                                    }
                                                ],
                                                direction: null,
                                                format: "",
                                                indent: 1,
                                                type: "wby-list-item",
                                                version: 1,
                                                value: 1
                                            }
                                        ],
                                        direction: null,
                                        format: "",
                                        indent: 0,
                                        type: "wby-list",
                                        version: 1,
                                        styleId: "",
                                        listType: "bullet",
                                        start: 1,
                                        tag: "ul"
                                    }
                                ],
                                direction: null,
                                format: "",
                                indent: 0,
                                type: "wby-list-item",
                                version: 1,
                                value: 1
                            }
                        ],
                        direction: null,
                        format: "",
                        indent: 0,
                        type: "wby-list",
                        version: 1,
                        styleId: "",
                        listType: "bullet",
                        start: 1,
                        tag: "ul"
                    }
                ],
                direction: null,
                format: "",
                indent: 0,
                type: "root",
                version: 1
            }
        }
    },
    {
        name: "a numbered list with a start",
        html: '<ol start="3"><li>one</li><li>two</li></ol>',
        state: {
            root: {
                children: [
                    {
                        children: [
                            {
                                children: [
                                    {
                                        detail: 0,
                                        format: 0,
                                        mode: "normal",
                                        style: "",
                                        text: "one",
                                        type: "text",
                                        version: 1
                                    }
                                ],
                                direction: null,
                                format: "",
                                indent: 0,
                                type: "wby-list-item",
                                version: 1,
                                value: 1
                            },
                            {
                                children: [
                                    {
                                        detail: 0,
                                        format: 0,
                                        mode: "normal",
                                        style: "",
                                        text: "two",
                                        type: "text",
                                        version: 1
                                    }
                                ],
                                direction: null,
                                format: "",
                                indent: 0,
                                type: "wby-list-item",
                                version: 1,
                                value: 2
                            }
                        ],
                        direction: null,
                        format: "",
                        indent: 0,
                        type: "wby-list",
                        version: 1,
                        styleId: "",
                        listType: "number",
                        start: 1,
                        tag: "ol"
                    }
                ],
                direction: null,
                format: "",
                indent: 0,
                type: "root",
                version: 1
            }
        }
    },
    {
        name: "a link",
        html: '<p>Before <a href="https://webiny.com" target="_blank" rel="noopener noreferrer">My webiny link</a> after</p>',
        state: {
            root: {
                children: [
                    {
                        children: [
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: "Before ",
                                type: "text",
                                version: 1
                            },
                            {
                                children: [
                                    {
                                        detail: 0,
                                        format: 0,
                                        mode: "normal",
                                        style: "",
                                        text: "My webiny link",
                                        type: "text",
                                        version: 1
                                    }
                                ],
                                direction: null,
                                format: "",
                                indent: 0,
                                type: "wby-link",
                                version: 1,
                                rel: "noopener noreferrer",
                                target: "_blank",
                                title: null,
                                alt: null,
                                url: "https://webiny.com"
                            },
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: " after",
                                type: "text",
                                version: 1
                            }
                        ],
                        direction: null,
                        format: "",
                        indent: 0,
                        textFormat: 0,
                        textStyle: "",
                        type: "wby-paragraph",
                        version: 1
                    }
                ],
                direction: null,
                format: "",
                indent: 0,
                type: "root",
                version: 1
            }
        }
    },
    {
        name: "a quote",
        html: "<blockquote>My quote block</blockquote>",
        state: {
            root: {
                children: [
                    {
                        children: [
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: "My quote block",
                                type: "text",
                                version: 1
                            }
                        ],
                        direction: null,
                        format: "",
                        indent: 0,
                        type: "wby-quote",
                        version: 1
                    }
                ],
                direction: null,
                format: "",
                indent: 0,
                type: "root",
                version: 1
            }
        }
    },
    {
        name: "inline code",
        html: "<code>Text code formatting</code>",
        state: {
            root: {
                children: [
                    {
                        children: [
                            {
                                detail: 0,
                                format: 16,
                                mode: "normal",
                                style: "",
                                text: "Text code formatting",
                                type: "text",
                                version: 1
                            }
                        ],
                        direction: null,
                        format: "",
                        indent: 0,
                        textFormat: 16,
                        textStyle: "",
                        type: "wby-paragraph",
                        version: 1
                    }
                ],
                direction: null,
                format: "",
                indent: 0,
                type: "root",
                version: 1
            }
        }
    },
    {
        name: "an image",
        html: '<img src="https://example.com/x.svg?width=2500" alt="webiny image">',
        state: {
            root: {
                children: [],
                direction: null,
                format: "",
                indent: 0,
                type: "root",
                version: 1
            }
        }
    },
    {
        name: "inline styles",
        html: '<p style="text-align: center"><span style="color: rgb(255, 0, 0); font-size: 20px; font-weight: 700; white-space: pre-wrap">Red &amp; large</span></p>',
        state: {
            root: {
                children: [
                    {
                        children: [
                            {
                                detail: 0,
                                format: 1,
                                mode: "normal",
                                style: "",
                                text: "Red & large",
                                type: "text",
                                version: 1
                            }
                        ],
                        direction: null,
                        format: "center",
                        indent: 0,
                        textFormat: 1,
                        textStyle: "",
                        type: "wby-paragraph",
                        version: 1
                    }
                ],
                direction: null,
                format: "",
                indent: 0,
                type: "root",
                version: 1
            }
        }
    },
    {
        name: "entities and emoji",
        html: "<p>Čevapčići &nbsp;&mdash; 5 &lt; 6 &euro; 😀</p>",
        state: {
            root: {
                children: [
                    {
                        children: [
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: "Čevapčići  — 5 < 6 € 😀",
                                type: "text",
                                version: 1
                            }
                        ],
                        direction: null,
                        format: "",
                        indent: 0,
                        textFormat: 0,
                        textStyle: "",
                        type: "wby-paragraph",
                        version: 1
                    }
                ],
                direction: null,
                format: "",
                indent: 0,
                type: "root",
                version: 1
            }
        }
    },
    {
        name: "unclosed tags",
        html: "<p>One<p>Two <b>bold<i>both</b>italic</i>",
        state: {
            root: {
                children: [
                    {
                        children: [
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: "One",
                                type: "text",
                                version: 1
                            }
                        ],
                        direction: null,
                        format: "",
                        indent: 0,
                        textFormat: 0,
                        textStyle: "",
                        type: "wby-paragraph",
                        version: 1
                    },
                    {
                        children: [
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: "Two ",
                                type: "text",
                                version: 1
                            },
                            {
                                detail: 0,
                                format: 1,
                                mode: "normal",
                                style: "",
                                text: "bold",
                                type: "text",
                                version: 1
                            },
                            {
                                detail: 0,
                                format: 3,
                                mode: "normal",
                                style: "",
                                text: "both",
                                type: "text",
                                version: 1
                            },
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: "italic",
                                type: "text",
                                version: 1
                            }
                        ],
                        direction: null,
                        format: "",
                        indent: 0,
                        textFormat: 0,
                        textStyle: "",
                        type: "wby-paragraph",
                        version: 1
                    }
                ],
                direction: null,
                format: "",
                indent: 0,
                type: "root",
                version: 1
            }
        }
    },
    {
        name: "a table",
        html: "<table><tr><td>a</td><td>b</td></tr></table>",
        state: {
            root: {
                children: [
                    {
                        children: [
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: "a",
                                type: "text",
                                version: 1
                            }
                        ],
                        direction: null,
                        format: "",
                        indent: 0,
                        textFormat: 0,
                        textStyle: "",
                        type: "wby-paragraph",
                        version: 1
                    },
                    {
                        children: [
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: "b",
                                type: "text",
                                version: 1
                            }
                        ],
                        direction: null,
                        format: "",
                        indent: 0,
                        textFormat: 0,
                        textStyle: "",
                        type: "wby-paragraph",
                        version: 1
                    }
                ],
                direction: null,
                format: "",
                indent: 0,
                type: "root",
                version: 1
            }
        }
    },
    {
        name: "the editor's own markup",
        html: '<h2 class="wby-heading"><span style="white-space: pre-wrap;">Title</span></h2><p class="wby-paragraph" data-theme-text-style-name="p1"><span style="white-space: pre-wrap;">Text </span><strong style="color: var(--primary)">x</strong><br>next</p>',
        state: {
            root: {
                children: [
                    {
                        children: [
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: "Title",
                                type: "text",
                                version: 1
                            }
                        ],
                        tag: "h2",
                        direction: null,
                        format: "",
                        indent: 0,
                        type: "wby-heading",
                        version: 1
                    },
                    {
                        children: [
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: "Text ",
                                type: "text",
                                version: 1
                            },
                            {
                                detail: 0,
                                format: 1,
                                mode: "normal",
                                style: "",
                                text: "x",
                                type: "text",
                                version: 1
                            },
                            {
                                type: "linebreak",
                                version: 1
                            },
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: "next",
                                type: "text",
                                version: 1
                            }
                        ],
                        direction: null,
                        format: "",
                        indent: 0,
                        textFormat: 0,
                        textStyle: "",
                        type: "wby-paragraph",
                        version: 1
                    }
                ],
                direction: null,
                format: "",
                indent: 0,
                type: "root",
                version: 1
            }
        }
    },
    {
        name: "an empty string",
        html: "",
        state: {
            root: {
                children: [],
                direction: null,
                format: "",
                indent: 0,
                type: "root",
                version: 1
            }
        }
    },
    {
        name: "text without tags",
        html: "just text",
        state: {
            root: {
                children: [
                    {
                        children: [
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: "just text",
                                type: "text",
                                version: 1
                            }
                        ],
                        direction: null,
                        format: "",
                        indent: 0,
                        textFormat: 0,
                        textStyle: "",
                        type: "wby-paragraph",
                        version: 1
                    }
                ],
                direction: null,
                format: "",
                indent: 0,
                type: "root",
                version: 1
            }
        }
    },
    {
        name: "content after a stray closing body tag",
        html: "<p>a</p></body></html><p>b</p>",
        state: {
            root: {
                children: [
                    {
                        children: [
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: "a",
                                type: "text",
                                version: 1
                            }
                        ],
                        direction: null,
                        format: "",
                        indent: 0,
                        textFormat: 0,
                        textStyle: "",
                        type: "wby-paragraph",
                        version: 1
                    },
                    {
                        children: [
                            {
                                detail: 0,
                                format: 0,
                                mode: "normal",
                                style: "",
                                text: "b",
                                type: "text",
                                version: 1
                            }
                        ],
                        direction: null,
                        format: "",
                        indent: 0,
                        textFormat: 0,
                        textStyle: "",
                        type: "wby-paragraph",
                        version: 1
                    }
                ],
                direction: null,
                format: "",
                indent: 0,
                type: "root",
                version: 1
            }
        }
    }
];
