import { getIcon } from "../utils/icon-utils.js";

export class PdfSelectionToolbar {

    constructor(app) {
        this.app = app;
        this.toolbarManager = app.toolbarManager;

        this.mainToolbar = null;
        this.highlightColorInput = null;

        this.selectedHighlight = null;

        this.handleSelectionChange =
            this.handleSelectionChange.bind(this);

        this.handleHighlightSelection =
            this.handleHighlightSelection.bind(this);

        this.createMainToolbar();

        this.toolbarManager.registerMode(
            "pdf-selection",
            this.mainToolbar
        );

        document.addEventListener(
            "pdftextselectionchange",
            this.handleSelectionChange
        );

        document.addEventListener(
            "pdfhighlightselectionchange",
            this.handleHighlightSelection
        );
    }

    

createButton(
    action,
    title,
    paths,
    label,
    onClick,
    extraClass = ""
) {
    const iconNames = {
        copy: "copy",
        highlight: "highlighter",
        underline: "underline",
        strikethrough: "strikethrough",
        "double-strikethrough": "double-strikethrough",
        remove: "trash-2",
        "remove-highlight": "trash-2",
        changeColor: "palette",
        "change-highlight-color": "palette",
        close: "x",
        "close-highlight": "x"
    };

    const iconName = iconNames[action];

    const button = document.createElement("button");

    button.type = "button";

    button.className =
        "tool-button pdf-selection-toolbar-button";

    if (extraClass) {
        button.classList.add(extraClass);
    }

    button.dataset.action = action;
    button.title = title;

    button.innerHTML = `
        ${getIcon(iconName, {
            size: 19,
            className: "pdf-selection-toolbar-icon",
            strokeWidth: 2
        })}

        <span class="pdf-selection-toolbar-label">
            ${label}
        </span>
    `;

    button.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();

        onClick();
    });

    return button;
}



    createMainToolbar() {
        this.mainToolbar =
            document.createElement("div");

        this.mainToolbar.className =
            "pdf-selection-toolbar";

        this.showTextSelectionControls();
    }


showTextSelectionControls() {
    this.selectedHighlight = null;

    this.updateHighlightSelectionVisual();

    this.mainToolbar.innerHTML = "";

    const copyButton = this.createButton(
        "copy",
        "Copy selected text",
        [
            "M8 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2",
            "M10 2h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z"
        ],
        "Copy",
        () => this.copySelection()
    );

    const highlightButton = this.createButton(
        "highlight",
        "Highlight selected text",
        [
            "m9 11-6 6v3h9l3-3",
            "M22 12l-4.5 4.5",
            "M16 6l6 6",
            "M2 22h20"
        ],
        "Highlight",
        () => this.applyHighlight(
            this.selectedHighlightColor || "#ffeb3b"
        )
    );

    const underlineButton = this.createButton(
        "underline",
        "Underline selected text",
        [
            "M6 3v7a6 6 0 0 0 12 0V3",
            "M4 21h16"
        ],
        "Underline",
        () => this.applyTextMarkup("underline")
    );

    const strikeButton = this.createButton(
        "strikethrough",
        "Strikethrough selected text",
        [
            "M4 12h16",
            "M7 5.5C7.8 4 9.5 3 12 3c3 0 5 1.5 5 3.5",
            "M17 18.5C16.2 20 14.5 21 12 21c-3 0-5-1.5-5-3.5"
        ],
        "Strike",
        () => this.applyTextMarkup("strikethrough")
    );

    const doubleStrikeButton = this.createButton(
        "double-strikethrough",
        "Double strikethrough selected text",
        [
            "M4 10h16",
            "M4 14h16",
            "M7 5.5C7.8 4 9.5 3 12 3c3 0 5 1.5 5 3.5",
            "M17 18.5C16.2 20 14.5 21 12 21c-3 0-5-1.5-7-3.5"
        ],
        "Double",
        () => this.applyTextMarkup("doubleStrikethrough")
    );

    const closeButton = this.createButton(
        "close",
        "Close selection toolbar",
        [
            "M18 6 6 18",
            "M6 6l12 12"
        ],
        "Close",
        () => this.closeSelection()
    );

    const buttons = [
        copyButton,
        highlightButton,
        underlineButton,
        strikeButton,
        doubleStrikeButton,
        closeButton
    ];

    buttons.forEach(button => {
        if (button) {
            this.mainToolbar.appendChild(button);
        }
    });

    if (this.highlightColorInput) {
        this.mainToolbar.appendChild(
            this.highlightColorInput
        );
    }
}


    showHighlightControls() {
        this.mainToolbar.innerHTML = "";

        const removeButton = this.createButton(
            "remove-highlight",
            "Remove this highlight",
            `
                <path d="M3 6h18"/>
                <path d="M8 6V4h8v2"/>
                <path d="m19 6-1 14H6L5 6"/>
                <path d="M10 11v5"/>
                <path d="M14 11v5"/>
            `,
            "Remove",
            () => this.removeSelectedHighlight()
        );

        this.highlightColorInput =
            document.createElement("input");

        this.highlightColorInput.type = "color";

        this.highlightColorInput.className =
            "pdf-selection-highlight-color-input";

        this.highlightColorInput.title =
            "Choose a new highlight colour";

        this.highlightColorInput.setAttribute(
            "aria-label",
            "Choose a new highlight colour"
        );

        const annotation =
            this.getSelectedHighlightAnnotation();

        this.highlightColorInput.value =
            annotation && annotation.color
                ? annotation.color
                : "#ffeb3b";

        this.highlightColorInput.addEventListener(
            "change",
            () => {
                this.changeSelectedHighlightColor(
                    this.highlightColorInput.value
                );
            }
        );

        const changeColorButton = this.createButton(
            "change-highlight-color",
            "Change highlight colour",
            `
                <path d="M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 1.8-4.3 1.5 1.5 0 0 1 1.1-2.7H19a2 2 0 0 0 2-2 9 9 0 0 0-9-9z"/>
                <circle cx="7.5" cy="10" r="1"/>
                <circle cx="10" cy="6.5" r="1"/>
                <circle cx="15" cy="7.5" r="1"/>
            `,
            "Change Colour",
            () => {
                this.highlightColorInput.click();
            }
        );

        const closeButton = this.createButton(
            "close-highlight",
            "Close highlight toolbar",
            `
                <path d="m18 6-12 12"/>
                <path d="m6 6 12 12"/>
            `,
            "Close",
            () => this.deselectHighlight()
        );

        this.mainToolbar.appendChild(removeButton);
        this.mainToolbar.appendChild(changeColorButton);
        this.mainToolbar.appendChild(closeButton);

        this.mainToolbar.appendChild(
            this.highlightColorInput
        );
    }
    
applyTextMarkup(markupType) {
    const range = this.app.selection.activeRange;

    if (!range || range.collapsed) {
        this.closeSelection();
        return;
    }

    const pageNumber = this.app.document.currentPage;

    try {
        const annotation = this.app.annotations.addTextMarkup(
            range,
            pageNumber,
            markupType,
            "#123B78"
        );

        if (!annotation) {
            this.app.ui.setStatus(
                "Could not apply text formatting"
            );
            return;
        }

        this.app.annotations.renderPageAnnotations();

        this.app.selection.clear();

        this.toolbarManager.showDefault();

        const messages = {
            underline: "Text underlined",
            strikethrough: "Text struck through",
            doubleStrikethrough: "Double strikethrough applied"
        };

        this.app.ui.setStatus(
            messages[markupType] || "Text formatting applied"
        );

    } catch (error) {
        console.error("Text markup error:", error);

        this.app.ui.setStatus(
            error.message || "Could not apply text formatting"
        );
    }
}


   getSelectedHighlightAnnotation() {
    if (!this.selectedHighlight) {
        return null;
    }
    
    const annotation =
        this.app.annotations.findAnnotation(
            this.selectedHighlight.id
        );
    
    if (
        !annotation ||
        annotation.type !== "highlight" ||
        annotation.pageNumber !==
        this.selectedHighlight.pageNumber
    ) {
        return null;
    }
    
    return annotation;
}
updateHighlightSelectionVisual() {
    const highlights =
        this.app.ui.elements.annotationLayer.querySelectorAll(
            ".pdf-text-highlight"
        );

    highlights.forEach(highlight => {
        const isSelected =
            this.selectedHighlight &&
            highlight.dataset.id === this.selectedHighlight.id &&
            Number(highlight.dataset.page) ===
                this.selectedHighlight.pageNumber;

        highlight.classList.toggle(
            "selected-highlight",
            Boolean(isSelected)
        );
    });
}

    handleSelectionChange(event) {
    const detail = event.detail || {};
    
    const text = String(
        detail.text || ""
    ).trim();
    
    if (text) {
        this.showTextSelectionControls();
        
        this.toolbarManager.showMode(
            "pdf-selection"
        );
        
        return;
    }
    
    // Keep the toolbar open while a highlight is selected.
    if (this.selectedHighlight) {
        return;
    }
    
    const activeMode =
        this.toolbarManager.getActiveMode();
    
    if (activeMode === "pdf-selection") {
        this.toolbarManager.showDefault();
    }
}

    handleHighlightSelection(event) {
    const detail = event.detail || {};

    if (!detail.id || !detail.pageNumber) {
        return;
    }

    this.selectedHighlight = {
        id: detail.id,
        pageNumber: detail.pageNumber
    };

    this.updateHighlightSelectionVisual();

    this.showHighlightControls();

    this.toolbarManager.showMode(
        "pdf-selection"
    );
} 

    async copySelection() {
        const text =
            this.app.selection.getSelectedText();

        if (!text) {
            return;
        }

        try {
            if (
                navigator.clipboard &&
                navigator.clipboard.writeText
            ) {
                await navigator.clipboard.writeText(text);

            } else {
                this.copyUsingFallback(text);
            }

            this.app.ui.setStatus("Text copied");

        } catch (error) {
            try {
                this.copyUsingFallback(text);

                this.app.ui.setStatus("Text copied");

            } catch (fallbackError) {
                this.app.ui.setStatus(
                    "Unable to copy selected text"
                );
            }
        }
    }

    copyUsingFallback(text) {
        const textarea =
            document.createElement("textarea");

        textarea.value = text;

        textarea.setAttribute(
            "readonly",
            ""
        );

        textarea.style.position = "fixed";
        textarea.style.left = "-9999px";
        textarea.style.top = "0";

        document.body.appendChild(textarea);

        textarea.select();

        const copied =
            document.execCommand("copy");

        textarea.remove();

        if (!copied) {
            throw new Error(
                "Copy command failed."
            );
        }
    }

    applyHighlight(colour) {
        const range =
            this.app.selection.activeRange;

        if (!range || range.collapsed) {
            this.closeSelection();
            return;
        }

        const pageNumber =
            this.app.document.currentPage;

        this.app.annotations.addTextHighlight(
            range,
            pageNumber,
            colour,
            0.70
        );

        this.app.annotations.renderPageAnnotations();

        this.app.selection.clear();

        this.toolbarManager.showDefault();

        this.app.ui.setStatus("Text highlighted");
    }

    changeSelectedHighlightColor(colour) {
        if (!this.selectedHighlight) {
            return;
        }

        const updated =
            this.app.annotations.updateTextHighlight(
                this.selectedHighlight.pageNumber,
                this.selectedHighlight.id,
                colour
            );

        if (!updated) {
            this.app.ui.setStatus(
                "Unable to change highlight colour"
            );

            return;
        }

        this.app.annotations.renderPageAnnotations();
        this.updateHighlightSelectionVisual();

        this.app.ui.setStatus(
            "Highlight colour changed"
        );
    }

    removeSelectedHighlight() {
        if (!this.selectedHighlight) {
            return;
        }

        const removed =
            this.app.annotations.removeAnnotation(
                this.selectedHighlight.pageNumber,
                this.selectedHighlight.id
            );

        if (!removed) {
            this.app.ui.setStatus(
                "Unable to remove highlight"
            );

            return;
        }

        this.app.annotations.renderPageAnnotations();

        this.updateHighlightSelectionVisual();

this.selectedHighlight = null;

        this.toolbarManager.showDefault();

        this.app.ui.setStatus("Highlight removed");
    }

    deselectHighlight() {
    this.selectedHighlight = null;
    
    this.updateHighlightSelectionVisual();
    
    this.toolbarManager.showDefault();
}

    closeSelection() {
        this.selectedHighlight = null;

        this.app.selection.clear();

        this.toolbarManager.showDefault();
    }

    destroy() {
        document.removeEventListener(
            "pdftextselectionchange",
            this.handleSelectionChange
        );

        document.removeEventListener(
            "pdfhighlightselectionchange",
            this.handleHighlightSelection
        );

        const activeMode =
            this.toolbarManager.getActiveMode();

        if (activeMode === "pdf-selection") {
            this.toolbarManager.showDefault();
        }

        if (this.mainToolbar) {
            this.mainToolbar.remove();
        }
    }
}
