
import { getIcon } from "../utils/icon-utils.js";
import { ColorPicker } from "../components/color-picker.js";

export class PdfSelectionToolbar {

    constructor(app) {
        this.app = app;
        this.toolbarManager = app.toolbarManager;

        this.mainToolbar = null;

        this.highlightColorPicker = null;
        this.selectedHighlightColor = "#ffeb3b";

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
            edit: "edit",
            previous: "arrow-left",
    next: "arrow-right",
    done: "check",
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
            ${getIcon(iconNames[action], {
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


    destroyHighlightColorPicker() {
        if (!this.highlightColorPicker) {
            return;
        }

        this.highlightColorPicker.destroy();

        this.highlightColorPicker = null;
    }


    createHighlightColorControl(
        label,
        initialColor,
        onChange
    ) {
        const control = document.createElement("div");

        control.className =
            "pdf-selection-color-control";

        this.highlightColorPicker = new ColorPicker({
            color: initialColor,
            showOpacity: false,

            onChange: color => {
                onChange(color);
            }
        });

        const pickerElement =
            this.highlightColorPicker.element;

        pickerElement.classList.add(
            "pdf-selection-color-picker"
        );

        const labelElement =
            document.createElement("span");

        labelElement.className =
            "pdf-selection-color-label";

        labelElement.textContent = label;

        control.appendChild(pickerElement);
        control.appendChild(labelElement);

        return control;
    }

showTextSelectionControls() {
    this.destroyHighlightColorPicker();
    
    this.selectedHighlight = null;
    
    this.updateHighlightSelectionVisual();
    
    this.mainToolbar.innerHTML = "";
    
    const copyButton = this.createButton(
        "copy",
        "Copy selected text",
        [],
        "Copy",
        () => this.copySelection()
    );
    
    const highlightButton = this.createButton(
        "highlight",
        "Highlight selected text",
        [],
        "Highlight",
        () => this.applyHighlight(
            this.selectedHighlightColor
        )
    );
    
    const underlineButton = this.createButton(
        "underline",
        "Underline selected text",
        [],
        "Underline",
        () => this.applyTextMarkup("underline")
    );
    
    const strikeButton = this.createButton(
        "strikethrough",
        "Strikethrough selected text",
        [],
        "Strike",
        () => this.applyTextMarkup("strikethrough")
    );
    
    const doubleStrikeButton = this.createButton(
        "double-strikethrough",
        "Double strikethrough selected text",
        [],
        "Double",
        () => this.applyTextMarkup("doubleStrikethrough")
    );
    
    const closeButton = this.createButton(
        "close",
        "Close selection toolbar",
        [],
        "Close",
        () => this.closeSelection()
    );
    
    this.mainToolbar.append(
        copyButton,
        highlightButton,
        underlineButton,
        strikeButton,
        doubleStrikeButton,
        closeButton
    );
}
 


  showHighlightControls() {
    this.destroyHighlightColorPicker();

    this.mainToolbar.innerHTML = "";

    const annotation =
        this.getSelectedHighlightAnnotation();

    const currentColor =
        annotation && annotation.color
            ? annotation.color
            : "#ffeb3b";

    const removeButton = this.createButton(
        "remove-highlight",
        "Remove this highlight",
        [],
        "Remove",
        () => this.removeSelectedHighlight()
    );

    const colorControl =
        this.createHighlightColorControl(
            "Colour",
            currentColor,
            color => {
                this.changeSelectedHighlightColor(color);
            }
        );

    const closeButton = this.createButton(
        "close-highlight",
        "Close highlight toolbar",
        [],
        "Close",
        () => this.deselectHighlight()
    );

    this.mainToolbar.appendChild(removeButton);
    this.mainToolbar.appendChild(colorControl);
    this.mainToolbar.appendChild(closeButton);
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
    if (this.app.existingTextEditor?.isActive) {
        return;
    }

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

    if (this.selectedHighlight) {
        return;
    }

    const activeMode =
        this.toolbarManager.getActiveMode();

    if (activeMode === "pdf-selection") {
        this.destroyHighlightColorPicker();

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

        this.destroyHighlightColorPicker();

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

        this.selectedHighlight = null;

        this.destroyHighlightColorPicker();

        this.toolbarManager.showDefault();

        this.app.ui.setStatus("Highlight removed");
    }


    deselectHighlight() {
        this.selectedHighlight = null;

        this.destroyHighlightColorPicker();

        this.updateHighlightSelectionVisual();

        this.toolbarManager.showDefault();
    }


    closeSelection() {
        this.selectedHighlight = null;

        this.destroyHighlightColorPicker();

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

        this.destroyHighlightColorPicker();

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
