
import { PdfEditTextModel } from "./pdf-edit-text-model.js";
import { PdfEditRegionManager } from "./pdf-edit-region-manager.js";

export class PdfExistingTextEditor {

    constructor(app) {
        this.app = app;

        this.isActive = false;
        this.model = new PdfEditTextModel(app);
        this.regions = new PdfEditRegionManager(app);

        this.toolbar = null;
        this.renderSequence = 0;
        this.selectedTargetId = null;

        this.createToolbar();

        this.app.toolbarManager.registerMode(
            "pdf-existing-text-editor",
            this.toolbar
        );
    }

    /* =====================================================
       TOOLBAR
    ===================================================== */

    createToolbar() {
        this.toolbar = document.createElement("div");
        this.toolbar.className =
            "pdf-existing-text-editor-toolbar";

        this.toolbar.style.display = "flex";
        this.toolbar.style.alignItems = "center";
        this.toolbar.style.flexWrap = "wrap";
        this.toolbar.style.gap = "5px";

        this.fontFamilySelect = document.createElement("select");
        this.fontFamilySelect.className = "tool-button";
        this.fontFamilySelect.title = "Font family";

        const fonts = [
            ["Arial", "Arial"],
            ["Times New Roman", "Times New Roman"],
            ["Courier New", "Courier New"],
            ["Georgia", "Georgia"],
            ["Verdana", "Verdana"]
        ];

        for (const [value, label] of fonts) {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = label;
            this.fontFamilySelect.appendChild(option);
        }

        this.fontFamilySelect.addEventListener("change", () => {
            this.applyFormatting(
                "fontFamily",
                this.fontFamilySelect.value
            );
        });

        this.fontSizeDecrease = this.createToolButton(
            "A−",
            "Decrease font size",
            () => this.changeFontSize(-1)
        );

        this.fontSizeInput = document.createElement("input");
        this.fontSizeInput.type = "number";
        this.fontSizeInput.min = "1";
        this.fontSizeInput.max = "200";
        this.fontSizeInput.value = "12";
        this.fontSizeInput.title = "Font size";

        Object.assign(this.fontSizeInput.style, {
            width: "48px",
            minWidth: "48px",
            textAlign: "center"
        });

        this.fontSizeInput.className = "tool-button";

        this.fontSizeInput.addEventListener("change", () => {
            const size = Number(this.fontSizeInput.value);

            if (!Number.isFinite(size)) {
                return;
            }

            this.applyFormatting(
                "fontSize",
                Math.max(1, Math.min(200, size))
            );
        });

        this.fontSizeIncrease = this.createToolButton(
            "A+",
            "Increase font size",
            () => this.changeFontSize(1)
        );

        this.toolbar.append(
            this.fontFamilySelect,
            this.fontSizeDecrease,
            this.fontSizeInput,
            this.fontSizeIncrease
        );

        this.toolbar.append(
            this.createToolButton(
                "B",
                "Bold",
                () => this.toggleFormatting("bold"),
                true
            )
        );

        this.toolbar.append(
    this.createToolButton(
        "I",
        "Italic",
        () => this.toggleFormatting("italic"),
        true
    )
);

        this.toolbar.append(
            this.createToolButton(
                "U",
                "Underline",
                () => this.toggleFormatting("underline"),
                true
            )
        );

        this.toolbar.append(
            this.createToolButton(
                "S",
                "Strikethrough",
                () => this.toggleFormatting("strikethrough"),
                true
            )
        );

        this.toolbar.append(
            this.createToolButton(
                "S̳",
                "Double strikethrough",
                () => this.toggleFormatting("doubleStrikethrough"),
                true
            )
        );

        this.toolbar.append(
            this.createToolButton(
                "≡",
                "Align left",
                () => this.applyFormatting("textAlign", "left"),
                true
            )
        );

        this.toolbar.append(
            this.createToolButton(
                "☰",
                "Align center",
                () => this.applyFormatting("textAlign", "center"),
                true
            )
        );

        this.toolbar.append(
            this.createToolButton(
                "≣",
                "Align right",
                () => this.applyFormatting("textAlign", "right"),
                true
            )
        );

        this.toolbar.append(
            this.createToolButton(
                "☷",
                "Justify",
                () => this.applyFormatting("textAlign", "justify"),
                true
            )
        );

        const exitButton = this.createToolButton(
            "×",
            "Exit Edit PDF",
            () => this.exit()
        );

        exitButton.classList.add("edit-pdf-exit-button");

        this.toolbar.appendChild(exitButton);
    }

    createToolButton(label, title, onClick, toggle = false) {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "tool-button";
        button.textContent = label;
        button.title = title;
        button.setAttribute("aria-label", title);

        if (toggle) {
            button.dataset.format = title;
        }

        button.addEventListener("mousedown", event => {
            // Keep the active paragraph selection while using the toolbar.
            event.preventDefault();
        });

        button.addEventListener("click", onClick);

        return button;
    }

    /* =====================================================
       ENTER MODE
    ===================================================== */

    async enter() {
        if (
            this.isActive ||
            !this.app.document.hasDocument
        ) {
            return;
        }

        this.isActive = true;
        this.selectedTargetId = null;

        this.app.selection.clear();

        this.app.toolbarManager.showMode(
            "pdf-existing-text-editor"
        );

        const container =
            this.app.ui.elements.canvasContainer;

        if (container) {
            container.classList.add(
                "pdf-existing-text-editing"
            );
        }

        const button =
            this.app.ui.elements.editPdfButton;

        if (button) {
            button.classList.add("active");
            button.setAttribute("aria-pressed", "true");
        }

        this.app.ui.setStatus(
            "Detecting editable paragraphs..."
        );

        const viewport =
            this.app.document.currentViewport;

        if (!viewport) {
            this.app.ui.setStatus(
                "PDF viewport unavailable"
            );
            return;
        }

        await this.renderPage(
            this.app.document.currentPage,
            viewport
        );
    }

    /* =====================================================
       RENDER PAGE
    ===================================================== */

    async renderPage(pageNumber, viewport) {
        if (!this.isActive || !viewport) {
            return;
        }

        const sequence = ++this.renderSequence;
        const pdfDocument =
            this.app.document.pdfDocument;

        try {
            const pageData =
                await this.app.textExtraction.extractPage(
                    pageNumber
                );

            if (
                !this.isActive ||
                sequence !== this.renderSequence ||
                this.app.document.pdfDocument !== pdfDocument
            ) {
                return;
            }

            const pageModel =
                this.model.buildPage(pageData, viewport);

            for (const target of pageModel.targets) {
                if (!target.format) {
                    target.format = {
                        fontFamily: target.fontFamily || "Arial",
                        fontSize: target.fontSize || 12,
                        bold: target.fontWeight === "bold",
                        italic: target.fontStyle === "italic",
                        underline: false,
                        strikethrough: false,
                        doubleStrikethrough: false,
                        textAlign: "left"
                    };
                }
            }

            const count = this.regions.render(
                pageModel.targets,
                targetId => this.selectTarget(targetId),
                (targetId, text) => {
                    this.model.updateText(targetId, text);
                }
            );

            if (count === 0) {
                this.app.ui.setStatus(
                    "No editable paragraphs found on this page"
                );
                return;
            }

            this.app.ui.setStatus(
                `${count} editable paragraphs detected`
            );

        } catch (error) {
            console.error(
                "[Edit PDF] Paragraph detection failed:",
                error
            );

            this.app.ui.setStatus(
                "Text detection failed: " + error.message
            );
        }
    }

    /* =====================================================
       SELECT PARAGRAPH
    ===================================================== */

    selectTarget(targetId) {
        if (!this.isActive) {
            return;
        }

        const target = this.model.getTarget(targetId);

        if (!target) {
            return;
        }

        this.selectedTargetId = targetId;

        this.updateToolbarState(target);

        this.app.ui.setStatus("Editing paragraph");
    }

    /* =====================================================
       UPDATE TOOLBAR STATE
    ===================================================== */

    updateToolbarState(target) {
        if (!target) {
            return;
        }

        const format = target.format || {};

        this.fontFamilySelect.value =
            format.fontFamily || "Arial";

        this.fontSizeInput.value =
            format.fontSize || target.fontSize || 12;

        const buttons = this.toolbar.querySelectorAll(
            "[data-format]"
        );

        for (const button of buttons) {
            const name = button.dataset.format;

            const active =
                name === "Bold" ? format.bold :
                name === "Italic" ? format.italic :
                name === "Underline" ? format.underline :
                name === "Strikethrough" ? format.strikethrough :
                name === "Double strikethrough" ? format.doubleStrikethrough :
                false;

            button.classList.toggle("active", Boolean(active));
            button.setAttribute(
                "aria-pressed",
                String(Boolean(active))
            );
        }
    }

    /* =====================================================
       APPLY FORMATTING
    ===================================================== */

    applyFormatting(property, value) {
        if (!this.isActive || !this.selectedTargetId) {
            this.app.ui.setStatus(
                "Select a paragraph first"
            );
            return;
        }

        const target =
            this.model.getTarget(this.selectedTargetId);

        if (!target) {
            return;
        }

        if (!target.format) {
            target.format = {};
        }

        target.format[property] = value;
        target.formatChanged = true;
target.modified = true;
        this.regions.applyFormatting(
            target.id,
            property,
            value
        );

        this.updateToolbarState(target);

        this.app.ui.setStatus(
            "Paragraph formatting updated"
        );
    }

    /* =====================================================
       TOGGLE FORMATTING
    ===================================================== */

    toggleFormatting(property) {
        if (!this.selectedTargetId) {
            this.app.ui.setStatus(
                "Select a paragraph first"
            );
            return;
        }

        const target =
            this.model.getTarget(this.selectedTargetId);

        if (!target) {
            return;
        }

        if (!target.format) {
            target.format = {};
        }

        this.applyFormatting(
            property,
            !target.format[property]
        );
    }

    /* =====================================================
       CHANGE FONT SIZE
    ===================================================== */

    changeFontSize(amount) {
        if (!this.selectedTargetId) {
            this.app.ui.setStatus(
                "Select a paragraph first"
            );
            return;
        }

        const target =
            this.model.getTarget(this.selectedTargetId);

        if (!target) {
            return;
        }

        const currentSize =
            Number(target.format?.fontSize) ||
            Number(target.fontSize) ||
            12;

        const newSize = Math.max(
            1,
            Math.min(200, currentSize + amount)
        );

        this.fontSizeInput.value = newSize;

        this.applyFormatting("fontSize", newSize);
    }

    /* =====================================================
       EXIT MODE
    ===================================================== */

    exit() {
        if (!this.isActive) {
            return;
        }

        this.isActive = false;
        this.renderSequence++;

        this.regions.clear();
        this.selectedTargetId = null;

        const container =
            this.app.ui.elements.canvasContainer;

        if (container) {
            container.classList.remove(
                "pdf-existing-text-editing"
            );
        }

        const button =
            this.app.ui.elements.editPdfButton;

        if (button) {
            button.classList.remove("active");
            button.setAttribute("aria-pressed", "false");
        }

        this.app.selection.clear();
        this.app.toolbarManager.showDefault();

        this.app.ui.setStatus(
            "Edit PDF mode closed"
        );
    }

    /* =====================================================
       TOGGLE
    ===================================================== */

    toggle() {
        if (this.isActive) {
            this.exit();
        } else {
            this.enter();
        }
    }

    /* =====================================================
       CLEAR
    ===================================================== */

    clear() {
        this.exit();
        this.regions.clear();
        this.model.clear();
    }

    /* =====================================================
       DESTROY
    ===================================================== */

    destroy() {
        this.clear();

        this.regions.destroy();
        this.model.destroy();

        if (this.toolbar) {
            this.toolbar.remove();
            this.toolbar = null;
        }
    }
}
