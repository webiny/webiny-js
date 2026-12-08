import type { CmsModel as BaseCmsModel } from "~/types";
import type { CmsModelField as BaseCmsModelField } from "~/types";
import type { CmsModelFieldSettings as BaseCmsModelFieldSettings } from "~/types";

type CmsModelField = Omit<BaseCmsModelField, "storageId" | "settings"> & {
    settings: CmsModelFieldSettings;
};

interface CmsModelFieldSettings extends Omit<BaseCmsModelFieldSettings, "fields"> {
    fields?: CmsModelField[];
}

interface CmsModel extends Omit<BaseCmsModel, "fields"> {
    fields: CmsModelField[];
}

export const pageModel: CmsModel = {
    tenant: "root",
    name: "Page",
    group: "62f39c13ebe1d800091bf33c",
    description: "Page",
    modelId: "page",
    icon: {
        name: "fa/fas",
        value: "fa/fas",
        type: "fa/fas"
    },
    singularApiName: "PageModelApiName",
    pluralApiName: "PagesModelApiName",
    savedOn: "2022-12-19T19:10:02.731Z",
    titleFieldId: "id",
    layout: [
        ["kcq9kt40"],
        ["peeeyhtc"],
        ["t4pfesadsa"],
        ["ahterwfesi2"],
        ["rethawfesi2"],
        ["ahterwfesi3"],
        ["ngrejnoxj0wax"]
    ],
    tags: ["type:model"],
    fields: [
        {
            id: "peeeyhtc",
            fieldId: "content",
            type: "dynamicZone",
            label: "Content",
            tags: [],
            placeholder: null,
            help: "Various content fragments that make up the content of the article.",
            predefinedValues: {
                enabled: false,
                values: []
            },
            list: true,
            renderer: {
                name: "dynamicZone"
            },
            validation: [],
            listValidation: [
                {
                    name: "dynamicZone",
                    settings: {},
                    message: ""
                }
            ],
            settings: {
                templates: [
                    {
                        layout: [["dwodev6q"]],
                        name: "Hero #1",
                        gqlTypeName: "Hero",
                        icon: "fas/flag",
                        description: "The top piece of content on every page.",
                        id: "cv2zf965v324ivdc7e1vt",
                        fields: [
                            {
                                renderer: {
                                    name: "text-input"
                                },
                                label: "Title",
                                id: "dwodev6q",
                                type: "text",
                                validation: [
                                    {
                                        name: "required",
                                        message: "Value is required."
                                    }
                                ],
                                fieldId: "title"
                            },
                            {
                                settings: {
                                    type: "date"
                                },
                                renderer: {
                                    name: "date-time-input"
                                },
                                label: "Date",
                                id: "eyqi5168",
                                type: "datetime",
                                validation: [],
                                fieldId: "date",
                                storageId: "datetime@eyqi5168"
                            },
                            {
                                settings: {
                                    type: "time"
                                },
                                renderer: {
                                    name: "date-time-input"
                                },
                                label: "Time",
                                id: "zwnirh2r",
                                type: "datetime",
                                validation: [],
                                fieldId: "time",
                                storageId: "datetime@zwnirh2r"
                            },
                            {
                                settings: {
                                    type: "dateTimeWithTimezone"
                                },
                                renderer: {
                                    name: "date-time-input"
                                },
                                label: "Date Time With Timezone",
                                id: "wwn7s1rp",
                                type: "datetime",
                                validation: [],
                                fieldId: "dateTimeWithTimezone",
                                storageId: "datetime@wwn7s1rp"
                            },
                            {
                                settings: {
                                    type: "dateTimeWithoutTimezone"
                                },
                                renderer: {
                                    name: "date-time-input"
                                },
                                label: "Date Time Without Timezone",
                                id: "521a5932",
                                type: "datetime",
                                validation: [],
                                fieldId: "dateTimeWithoutTimezone",
                                storageId: "datetime@521a5932"
                            }
                        ],
                        validation: [
                            {
                                name: "minLength",
                                message: "You need to add at least 1 Hero template.",
                                settings: {
                                    value: "1"
                                }
                            },
                            {
                                name: "maxLength",
                                message: "You are allowed to add no more than 2 Hero templates.",
                                settings: {
                                    value: "2"
                                }
                            }
                        ]
                    },
                    {
                        layout: [["zsmj94iu"]],
                        name: "Simple Text #1",
                        gqlTypeName: "SimpleText",
                        icon: "fas/file-text",
                        description: "Simple paragraph of text.",
                        id: "81qiz2v453wx9uque0gox",
                        fields: [
                            {
                                renderer: {
                                    name: "long-text-text-area"
                                },
                                label: "Text",
                                id: "zsmj94iu",
                                type: "long-text",
                                validation: [],
                                fieldId: "text"
                            }
                        ],
                        validation: [
                            {
                                name: "minLength",
                                message: "You need to add at least 1 Simple Text template.",
                                settings: {
                                    value: "1"
                                }
                            }
                        ]
                    },
                    {
                        layout: [["ttyh493ugfd"], ["nli9u1rm"], ["lsd78slxc8"]],
                        name: "Objecting",
                        gqlTypeName: "Objecting",
                        icon: "fas/file-text",
                        description: "Objecting test.",
                        id: "9ht43gurhegkbdfsaafyads",
                        fields: [
                            {
                                id: "ttyh493ugfd",
                                fieldId: "nestedObject",
                                label: "Nested Object",
                                type: "object",
                                settings: {
                                    fields: [
                                        {
                                            id: "rt3uhvds",
                                            fieldId: "objectTitle",
                                            type: "text",
                                            label: "Object title",
                                            validation: [
                                                {
                                                    name: "required",
                                                    message: `"nestedObject.objectTitle" is required.`
                                                }
                                            ]
                                        },
                                        {
                                            id: "r329gdfhsaufdsa",
                                            fieldId: "objectNestedObject",
                                            type: "object",
                                            label: "Object nested object",
                                            list: true,
                                            settings: {
                                                fields: [
                                                    {
                                                        id: "g9huerprgds",
                                                        fieldId: "nestedObjectNestedTitle",
                                                        type: "text",
                                                        label: "Nested object nested title",
                                                        validation: [
                                                            {
                                                                name: "required",
                                                                message: `"nestedObject.objectNestedObject.nestedObjectNestedTitle" is required.`
                                                            }
                                                        ]
                                                    },
                                                    {
                                                        settings: {
                                                            type: "date"
                                                        },
                                                        renderer: {
                                                            name: "date-time-input"
                                                        },
                                                        label: "Date",
                                                        id: "6he8oex2",
                                                        type: "datetime",
                                                        validation: [],
                                                        fieldId: "date",
                                                        storageId: "datetime@6he8oex2"
                                                    },
                                                    {
                                                        settings: {
                                                            type: "time"
                                                        },
                                                        renderer: {
                                                            name: "date-time-input"
                                                        },
                                                        label: "Time",
                                                        id: "3k56vyr9",
                                                        type: "datetime",
                                                        validation: [],
                                                        fieldId: "time",
                                                        storageId: "datetime@3k56vyr9"
                                                    },
                                                    {
                                                        settings: {
                                                            type: "dateTimeWithTimezone"
                                                        },
                                                        renderer: {
                                                            name: "date-time-input"
                                                        },
                                                        label: "Date Time With Timezone",
                                                        id: "dualjcdv",
                                                        type: "datetime",
                                                        validation: [],
                                                        fieldId: "dateTimeWithTimezone",
                                                        storageId: "datetime@dualjcdv"
                                                    },
                                                    {
                                                        settings: {
                                                            type: "dateTimeWithoutTimezone"
                                                        },
                                                        renderer: {
                                                            name: "date-time-input"
                                                        },
                                                        label: "Date Time Without Timezone",
                                                        id: "7y789p8j",
                                                        type: "datetime",
                                                        validation: [],
                                                        fieldId: "dateTimeWithoutTimezone",
                                                        storageId: "datetime@7y789p8j"
                                                    }
                                                ]
                                            }
                                        }
                                    ]
                                },
                                renderer: {
                                    name: "dynamicZone"
                                }
                            },
                            {
                                type: "dynamicZone",
                                settings: {
                                    templates: [
                                        {
                                            name: "SuperNestedObject",
                                            gqlTypeName: "SuperNestedObject",
                                            icon: "fab/buysellads",
                                            description: "SuperNestedObject",
                                            id: "0emukbsvmzpozx2lzk883",
                                            fields: [
                                                {
                                                    type: "ref",
                                                    settings: {
                                                        models: [
                                                            {
                                                                modelId: "author"
                                                            }
                                                        ]
                                                    },
                                                    validation: [],
                                                    renderer: {
                                                        name: "ref-inputs"
                                                    },
                                                    list: true,
                                                    listValidation: [],
                                                    label: "Authors",
                                                    fieldId: "authors",
                                                    id: "tuuehcqp"
                                                }
                                            ],
                                            layout: [["tuuehcqp"]]
                                        }
                                    ]
                                },
                                renderer: {
                                    name: "dynamicZone"
                                },
                                validation: [],
                                label: "DynamicZone",
                                fieldId: "dynamicZone",
                                id: "nli9u1rm"
                            },
                            /**
                             * Add a dynamic zone field without any templates, to test for correct schema generation.
                             */
                            {
                                type: "dynamicZone",
                                settings: {
                                    templates: []
                                },
                                renderer: {
                                    name: "dynamicZone"
                                },
                                validation: [],
                                label: "DynamicZone",
                                fieldId: "emptyDynamicZone",
                                id: "lsd78slxc8"
                            }
                        ]
                    },
                    {
                        layout: [["jms49ui"], ["xcv50da"]],
                        name: "Author",
                        gqlTypeName: "Author",
                        icon: "fas/file-text",
                        description: "Reference to an Author.",
                        id: "qi81z2v453wx9uque0gox",
                        validation: [
                            {
                                name: "minLength",
                                message: "You need to add at least 1 Simple Text template.",
                                settings: {
                                    value: "1"
                                }
                            }
                        ],
                        fields: [
                            {
                                id: "jms49ui",
                                list: false,
                                help: "",
                                label: "Author",
                                fieldId: "author",
                                type: "ref",
                                validation: [
                                    {
                                        name: "required",
                                        message: "Please select an author"
                                    }
                                ],
                                listValidation: [],
                                settings: {
                                    models: [{ modelId: "author" }]
                                },
                                placeholder: "placeholder text",
                                predefinedValues: {
                                    enabled: false,
                                    values: []
                                },
                                renderer: {
                                    name: "renderer"
                                }
                            },
                            {
                                id: "xcv50da",
                                list: true,
                                help: "",
                                label: "Authors",
                                fieldId: "authors",
                                type: "ref",
                                validation: [
                                    {
                                        name: "required",
                                        message: "Please select some authors"
                                    }
                                ],
                                listValidation: [],
                                settings: {
                                    models: [{ modelId: "author" }]
                                },
                                placeholder: "placeholder text",
                                predefinedValues: {
                                    enabled: false,
                                    values: []
                                },
                                renderer: {
                                    name: "renderer"
                                }
                            }
                        ]
                    }
                ]
            }
        },
        {
            id: "kcq9kt40",
            fieldId: "header",
            type: "dynamicZone",
            label: "Header",
            tags: [],
            placeholder: null,
            help: "Select a page header that will be show at the top of your page.",
            predefinedValues: {
                enabled: false,
                values: []
            },
            list: false,
            renderer: {
                name: "dynamicZone"
            },
            validation: [],
            listValidation: [
                {
                    name: "dynamicZone",
                    settings: {},
                    message: ""
                }
            ],
            settings: {
                templates: [
                    {
                        name: "Text Header #1",
                        gqlTypeName: "TextHeader",
                        icon: "fas/file-text",
                        layout: [["6te8u0pe"]],
                        description: "Simple text based header.",
                        id: "g59qfds146gi4xq3tsu4n",
                        fields: [
                            {
                                renderer: {
                                    name: "text-input"
                                },
                                label: "Title",
                                id: "6te8u0pe",
                                type: "text",
                                validation: [],
                                fieldId: "title"
                            }
                        ]
                    },
                    {
                        name: "Image Header #1",
                        gqlTypeName: "ImageHeader",
                        icon: "far/image",
                        layout: [["lqp0175z"], ["1qc22e85"]],
                        description: "Text with background image.",
                        id: "k7yembax2xpbt7f2sobi2",
                        fields: [
                            {
                                renderer: {
                                    name: "text-input"
                                },
                                label: "Title",
                                id: "lqp0175z",
                                type: "text",
                                validation: [],
                                fieldId: "title"
                            },
                            {
                                settings: {
                                    imagesOnly: true
                                },
                                renderer: {
                                    name: "file-input"
                                },
                                label: "Image",
                                id: "1qc22e85",
                                type: "file",
                                validation: [],
                                fieldId: "image"
                            }
                        ]
                    }
                ]
            }
        },
        {
            id: "t4pfesadsa",
            fieldId: "objective",
            type: "dynamicZone",
            label: "Objective",
            listValidation: [],
            validation: [],
            settings: {
                templates: [
                    {
                        layout: [["ngutrblkf"]],
                        name: "Objecting",
                        gqlTypeName: "Objecting",
                        icon: "fas/file-text",
                        description: "Objecting test.",
                        id: "t804h3gufashguasffds",
                        fields: [
                            {
                                id: "ngutrblkf",
                                fieldId: "nestedObject",
                                label: "Nested Object",
                                type: "object",
                                settings: {
                                    fields: [
                                        {
                                            id: "gpbebgjbefs",
                                            fieldId: "objectTitle",
                                            type: "text",
                                            label: "Object title"
                                        },
                                        {
                                            id: "ijg4ufdsundsj",
                                            fieldId: "objectBody",
                                            type: "rich-text",
                                            label: "Object body"
                                        },
                                        {
                                            id: "xj0waxngrejno",
                                            fieldId: "objectNestedObject",
                                            type: "object",
                                            label: "Object nested object",
                                            list: true,
                                            settings: {
                                                fields: [
                                                    {
                                                        id: "hpgtierghpiue",
                                                        fieldId: "nestedObjectNestedTitle",
                                                        type: "text",
                                                        label: "Nested object nested title",
                                                        validation: [
                                                            {
                                                                name: "required",
                                                                message: `"nestedObjectNestedTitle" is required.`
                                                            }
                                                        ]
                                                    },
                                                    {
                                                        settings: {
                                                            type: "date"
                                                        },
                                                        renderer: {
                                                            name: "date-time-input"
                                                        },
                                                        label: "Date",
                                                        id: "6he8oex2",
                                                        type: "datetime",
                                                        validation: [],
                                                        fieldId: "date",
                                                        storageId: "datetime@6he8oex2"
                                                    },
                                                    {
                                                        settings: {
                                                            type: "time"
                                                        },
                                                        renderer: {
                                                            name: "date-time-input"
                                                        },
                                                        label: "Time",
                                                        id: "3k56vyr9",
                                                        type: "datetime",
                                                        validation: [],
                                                        fieldId: "time",
                                                        storageId: "datetime@3k56vyr9"
                                                    },
                                                    {
                                                        settings: {
                                                            type: "dateTimeWithTimezone"
                                                        },
                                                        renderer: {
                                                            name: "date-time-input"
                                                        },
                                                        label: "Date Time With Timezone",
                                                        id: "dualjcdv",
                                                        type: "datetime",
                                                        validation: [],
                                                        fieldId: "dateTimeWithTimezone",
                                                        storageId: "datetime@dualjcdv"
                                                    },
                                                    {
                                                        settings: {
                                                            type: "dateTimeWithoutTimezone"
                                                        },
                                                        renderer: {
                                                            name: "date-time-input"
                                                        },
                                                        label: "Date Time Without Timezone",
                                                        id: "7y789p8j",
                                                        type: "datetime",
                                                        validation: [],
                                                        fieldId: "dateTimeWithoutTimezone",
                                                        storageId: "datetime@7y789p8j"
                                                    }
                                                ]
                                            }
                                        }
                                    ]
                                },
                                renderer: {
                                    name: "dynamicZone"
                                }
                            }
                        ]
                    }
                ]
            }
        },
        {
            id: "ahterwfesi2",
            fieldId: "reference",
            help: "Single-value DZ with 2 templates",
            type: "dynamicZone",
            label: "Reference",
            listValidation: [],
            validation: [],
            settings: {
                templates: [
                    {
                        layout: [["gt409u8qhgoudsahfds"]],
                        name: "AuthorReference Field",
                        gqlTypeName: "Author",
                        icon: "fas/file-text",
                        description: "Reference field test.",
                        id: "tg9u4h3qgfsauighafs",
                        fields: [
                            {
                                id: "gt409u8qhgoudsahfds",
                                fieldId: "author",
                                label: "Reference Field",
                                type: "ref",
                                settings: {
                                    models: [
                                        {
                                            modelId: "author"
                                        }
                                    ]
                                }
                            }
                        ]
                    }
                ]
            }
        },
        {
            id: "rethawfesi2",
            fieldId: "references1",
            help: "Single value DZ with multi-value ref field.",
            type: "dynamicZone",
            list: false,
            label: "Reference",
            listValidation: [],
            validation: [],
            settings: {
                templates: [
                    {
                        layout: [["gt409u8qhgoudsahfds"]],
                        name: "AuthorReference Field",
                        gqlTypeName: "Authors",
                        icon: "fas/file-text",
                        description: "Reference field test.",
                        id: "tg9u4h3qgfsauighafs",
                        fields: [
                            {
                                id: "gt409u8qhgoudsahfds",
                                list: true,
                                fieldId: "authors",
                                label: "Reference Field",
                                type: "ref",
                                settings: {
                                    models: [
                                        {
                                            modelId: "author"
                                        }
                                    ]
                                }
                            }
                        ]
                    }
                ]
            }
        },
        {
            id: "ahterwfesi3",
            fieldId: "references2",
            help: "Multi-value DZ with a single-value ref field.",
            type: "dynamicZone",
            list: true,
            label: "Reference",
            listValidation: [],
            validation: [],
            settings: {
                templates: [
                    {
                        layout: [["gt409u8qhgoudsahfds"]],
                        name: "AuthorReference Field",
                        gqlTypeName: "Author",
                        icon: "fas/file-text",
                        description: "Reference field test.",
                        id: "tg9u4h3qgfsauighafs",
                        fields: [
                            {
                                id: "gt409u8qhgoudsahfds",
                                fieldId: "author",
                                label: "Reference Field",
                                type: "ref",
                                settings: {
                                    models: [
                                        {
                                            modelId: "author"
                                        }
                                    ]
                                }
                            }
                        ]
                    }
                ]
            }
        },
        /**
         *  Dynamic zone without templates will be skipped in the SDL generation process.
         *  This means that the parent `object` field will have 0 child fields.
         *  For that reason, we expect a GQL type with an `_empty: String` field.
         */
        {
            id: "ngrejnoxj0wax",
            fieldId: "ghostObject",
            type: "object",
            label: "Object that will generate a type with an _empty field.",
            settings: {
                fields: [
                    {
                        id: "rghpiuehpgtie",
                        fieldId: "emptyDynamicZone",
                        type: "dynamicZone",
                        label: "Dynamic zone without templates",
                        settings: {
                            templates: []
                        },
                        listValidation: [],
                        validation: []
                    }
                ]
            },
            listValidation: [],
            validation: []
        }
    ]
};
