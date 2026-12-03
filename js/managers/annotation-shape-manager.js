
import { getIcon } from "../utils/icon-utils.js";

import { PdfShapeToolbar } from "./pdf-shape-toolbar.js";
import { PdfShapeInteractionManager } from "./pdf-shape-interaction-manager.js";
import { PdfShapeRenderer } from "./pdf-shape-renderer.js";
import { PdfShapeGeometry } from "./pdf-shape-geometry.js";

export class PdfAnnotationShapeManager {

    constructor() {
        this.app = null;
        this.annotations = null;
        this.toolbarManager = null;
        this.layer = null;

        this.mainButton = null;
        this.toolbar = null;

        this.toolbarUI = null;
        this.interaction = null;
        this.renderer = null;

        this.active = false;
        this.activeTool = null;
        this.selectMode = false;
        this.creating = false;
        this.selectedId = null;

        this.pointerId = null;
        this.startPoint = null;
        this.currentPoint = null;

        this.shapeType = "rectangle";
        this.color = "#123B78";
        this.fillColor = "#BBD3F5";
        this.thickness = 2;

        this.handlePointerDown =
            this.handlePointerDown.bind(this);

        this.handlePointerMove =
            this.handlePointerMove.bind(this);

        this.handlePointerUp =
            this.handlePointerUp.bind(this);

        this.handlePointerCancel =
            this.handlePointerCancel.bind(this);
    }

    initialize(annotations) {
        this.annotations = annotations;
        this.app = annotations.app;
        this.toolbarManager = this.app.toolbarManager;
        this.layer = this.app.ui.elements.annotationLayer;

        if (!this.layer || !this.toolbarManager) {
            console.error(
                "Shape manager: required elements not found."
            );
            return;
        }

        this.interaction =
            new PdfShapeInteractionManager(this);

        this.renderer = new PdfShapeRenderer(this);

        this.createMainButton();

        this.toolbarUI = new PdfShapeToolbar(this);
        this.toolbar = this.toolbarUI.create();

        this.bindEvents();
    }
    
get shapeType() {
    return this._shapeType;
}


set shapeType(value) {
    if (!value) {
        return;
    }

    this._shapeType = value;

    if (!this.toolbarUI) {
        return;
    }

    if (this.selectMode) {
        this.deselectShape();
    }

    this.selectMode = false;

    this.toolbarUI.updateSelectButton(false);
    this.toolbarUI.updateShape(value);

    this.updateActiveTool("shape:" + value);
}


updateActiveTool(tool) {
    this.activeTool = tool;

    const selectButton = this.toolbar?.querySelector(
        ".shape-select-mode"
    );

    const shapeTrigger = this.toolbar?.querySelector(
        ".shape-picker-trigger"
    );

    const shapeOptions = this.toolbar?.querySelectorAll(
        ".shape-picker-option"
    );

    const isSelect = tool === "select";
    const isShape = Boolean(
        tool && tool.startsWith("shape:")
    );

    this.toolbarUI?.updateSelectButton(isSelect);

    if (selectButton) {
        selectButton.setAttribute(
            "aria-pressed",
            String(isSelect)
        );
    }

    if (shapeTrigger) {
        shapeTrigger.classList.toggle(
            "active",
            isShape
        );

        shapeTrigger.setAttribute(
            "aria-pressed",
            String(isShape)
        );
    }

    shapeOptions?.forEach(option => {
        const isActive =
            isShape &&
            option.dataset.shape === tool.substring(6);

        option.classList.toggle("active", isActive);

        option.setAttribute(
            "aria-pressed",
            String(isActive)
        );
    });
}


    createMainButton() {
        const penButton = this.app.ui.elements.drawButton;

        if (!penButton) {
            return;
        }

        this.mainButton = document.createElement("button");
        this.mainButton.type = "button";
        this.mainButton.id = "shapeButton";
        this.mainButton.className = penButton.className;
        this.mainButton.title = "Add shapes";
        this.mainButton.setAttribute("aria-label", "Add shapes");

        this.mainButton.innerHTML =
            getIcon("shapes") + "<span>Shapes</span>";

        penButton.parentElement.insertBefore(
            this.mainButton,
            penButton.nextSibling
        );

        this.mainButton.addEventListener("click", () => {
            this.toggleMode();
        });
    }

    bindEvents() {
        this.layer.addEventListener(
            "pointerdown",
            this.handlePointerDown,
            true
        );

        this.layer.addEventListener(
            "pointermove",
            this.handlePointerMove,
            true
        );

        this.layer.addEventListener(
            "pointerup",
            this.handlePointerUp,
            true
        );

        this.layer.addEventListener(
            "pointercancel",
            this.handlePointerCancel,
            true
        );
    }

    handlePointerDown(event) {
        this.interaction.handlePointerDown(event);
    }

    handlePointerMove(event) {
        this.interaction.handlePointerMove(event);
    }

    handlePointerUp(event) {
        this.interaction.handlePointerUp(event);
    }

    handlePointerCancel(event) {
        this.interaction.handlePointerCancel(event);
    }

    toggleMode() {
        if (this.active) {
            this.closeMode();
        } else {
            this.activateMode();
        }
    }

   activateMode() {
    if (!this.app.document.pdfDocument) {
        return;
    }

    if (this.app.annotations.isAddingText) {
        this.app.annotations.isAddingText = false;
    }

    this.app.formatter?.hide();
    this.app.selection?.clear();

    if (this.app.annotations.selectedId) {
        this.app.annotations.deselectAnnotation();
    }

    this.app.annotations.drawingManager?.deactivate();

    this.active = true;
    this.selectMode = false;
    this.activeTool = null;

    this.layer.style.pointerEvents = "auto";
    this.layer.style.touchAction = "none";

    this.mainButton?.classList.add("active");

    this.updateActiveTool(null);

    this.toolbarUI.updateDeleteButton(false);
    this.toolbarUI.updateFillAvailability();

    this.toolbarManager.showMode("shape-tools");

    this.renderSelectionControls();
} 

   setSelectMode(active) {
    if (!this.active) {
        return;
    }

    this.selectMode = Boolean(active);

    if (this.selectMode) {
        this.creating = false;
        this.removePreview();

        this.updateActiveTool("select");

    } else {
        this.deselectShape();
        this.updateActiveTool(null);
    }
} 

  closeMode() {
    this.active = false;
    this.selectMode = false;
    this.creating = false;

    this.interaction?.destroy();

    this.releasePointer();
    this.removePreview();

    this.deselectShape();

    this.toolbarUI?.closePickers();

    this.updateActiveTool(null);

    this.toolbarUI?.updateDeleteButton(false);

    this.mainButton?.classList.remove("active");

    if (this.layer) {
        this.layer.style.touchAction = "";
    }

    if (
        this.toolbarManager?.getActiveMode() === "shape-tools"
    ) {
        this.toolbarManager.showDefault();
    }

    this.renderSelectionControls();
}

    getViewportPoint(event) {
        const viewport = this.annotations.getCurrentViewport();

        if (!viewport) {
            return null;
        }

        const rect = this.layer.getBoundingClientRect();

        const point = viewport.convertToPdfPoint(
            event.clientX - rect.left,
            event.clientY - rect.top
        );

        return {
            x: point[0],
            y: point[1]
        };
    }

    capturePointer(event) {
        this.pointerId = event.pointerId;

        try {
            this.layer.setPointerCapture(event.pointerId);
        } catch (error) {
            // Pointer capture may not be available.
        }
    }

    releasePointer() {
        if (this.pointerId === null) {
            return;
        }

        try {
            if (this.layer.hasPointerCapture(this.pointerId)) {
                this.layer.releasePointerCapture(this.pointerId);
            }
        } catch (error) {
            // Ignore unavailable pointer capture.
        }

        this.pointerId = null;
    }

    normalizeBounds(start, end) {
        return PdfShapeGeometry.normalizeBounds(start, end);
    }

    createShapePoints(type, bounds) {
        return PdfShapeGeometry.createPoints(type, bounds);
    }

    finishCreation() {
    const bounds = this.normalizeBounds(
        this.startPoint,
        this.currentPoint
    );

    this.creating = false;
    this.removePreview();

    if (
        bounds.x2 - bounds.x1 < 2 ||
        bounds.y2 - bounds.y1 < 2
    ) {
        return;
    }

    this.annotations.addAnnotation(
        this.app.document.currentPage,
        {
            type: "drawing",
            shapeType: this.shapeType,
            bounds,
            points: this.createShapePoints(
                this.shapeType,
                bounds
            ),
            color: this.color,
            fillColor: this.fillColor,
            fillOpacity: 1,
            thickness: this.thickness,
            opacity: 1,
            rotation: 0
        }
    );

    this.deselectShape();

    this.toolbarUI.updateDeleteButton(false);

    this.renderAnnotations();
    this.renderSelectionControls();
} 

    renderPreview() {
        this.removePreview();

        const viewport = this.annotations.getCurrentViewport();

        if (!viewport) {
            return;
        }

        const bounds = this.normalizeBounds(
            this.startPoint,
            this.currentPoint
        );

        const points = this.createShapePoints(
            this.shapeType,
            bounds
        );

        const svg = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "svg"
        );

        svg.classList.add("pdf-shape-preview");

        Object.assign(svg.style, {
            position: "absolute",
            left: "0",
            top: "0",
            width: "100%",
            height: "100%",
            overflow: "visible",
            pointerEvents: "none",
            zIndex: "20"
        });

        const path = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "path"
        );

        const closed = PdfShapeGeometry.isClosed(this.shapeType);

        const pathData = points.map((point, index) => {
            const screen = viewport.convertToViewportPoint(
                point.x,
                point.y
            );

            return `${index === 0 ? "M" : "L"} ${screen[0]} ${screen[1]}`;
        }).join(" ");

        path.setAttribute(
            "d",
            closed ? `${pathData} Z` : pathData
        );

        path.setAttribute(
            "fill",
            closed ? this.fillColor : "none"
        );
        path.setAttribute("fill-opacity", "1");
        path.setAttribute("stroke", this.color);
        path.setAttribute(
            "stroke-width",
            String(this.thickness * viewport.scale)
        );
        path.setAttribute("stroke-linejoin", "round");
        path.setAttribute("stroke-linecap", "round");

        svg.appendChild(path);
        this.layer.appendChild(svg);
    }

    removePreview() {
        this.layer?.querySelectorAll(
            ".pdf-shape-preview"
        ).forEach(element => element.remove());
    }

    getShape(id) {
        const annotation = this.annotations.findAnnotation(id);

        if (!annotation || !annotation.shapeType) {
            return null;
        }

        return annotation;
    }

    selectShape(id) {
    if (!this.active || !this.selectMode) {
        return;
    }

    const annotation = this.getShape(id);

    if (!annotation) {
        return;
    }

    this.selectedId = id;

    this.color = annotation.color || "#123B78";
    this.fillColor = annotation.fillColor || "#BBD3F5";
    this.thickness = Number(annotation.thickness) || 2;

    this.toolbarUI.updateColor(this.color);
    this.toolbarUI.updateFillColor(this.fillColor);
    this.toolbarUI.updateThickness(this.thickness);
    this.toolbarUI.updateDeleteButton(true);

    this.renderSelectionControls();
} 

    deselectShape() {
    this.selectedId = null;
    
    this.toolbarUI?.updateDeleteButton(false);
    
    this.layer?.querySelectorAll(
        ".pdf-shape-selection-overlay"
    ).forEach(element => {
        element.remove();
    });
}

   
deleteSelectedShape() {
    if (!this.selectedId) {
        return false;
    }

    const annotation = this.getShape(this.selectedId);

    if (!annotation) {
        this.deselectShape();
        return false;
    }

    const removed = this.annotations.removeAnnotation(
        annotation.pageNumber,
        annotation.id
    );

    if (!removed) {
        return false;
    }

    this.deselectShape();

    this.renderAnnotations();
    this.renderSelectionControls();

    return true;
}


    updateSelectedShape(changes = {}) {
        const annotation = this.getShape(this.selectedId);

        if (!annotation) {
            return;
        }

        Object.assign(annotation, changes);

        this.renderAnnotations();
        this.renderSelectionControls();
    }

    renderAnnotations() {
    this.annotations.renderPageAnnotations();
} 

    renderSelectionControls() {
    this.layer?.querySelectorAll(
        ".pdf-shape-selection-overlay"
    ).forEach(element => {
        element.remove();
    });
    
    if (
        !this.active ||
        !this.selectMode ||
        !this.selectedId
    ) {
        return;
    }
    
    const annotation = this.getShape(this.selectedId);
    
    if (!annotation) {
        this.selectedId = null;
        this.toolbarUI?.updateDeleteButton(false);
        return;
    }
    
    const viewport = this.annotations.getCurrentViewport();
    
    if (!viewport) {
        return;
    }
    
    const rotatedPoints = PdfShapeGeometry.rotatePoints(
        annotation.points,
        Number(annotation.rotation) || 0
    );
    
    const screenPoints = rotatedPoints.map(point =>
        viewport.convertToViewportPoint(point.x, point.y)
    );
    
    const xs = screenPoints.map(point => point[0]);
    const ys = screenPoints.map(point => point[1]);
    
    const left = Math.min(...xs);
    const right = Math.max(...xs);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    
    const overlay = document.createElement("div");
    
    overlay.className = "pdf-shape-selection-overlay";
    overlay.dataset.id = annotation.id;
    
    Object.assign(overlay.style, {
        left: `${left}px`,
        top: `${top}px`,
        width: `${Math.max(1, right - left)}px`,
        height: `${Math.max(1, bottom - top)}px`
    });
    
    const outline = document.createElement("div");
    
    outline.className = "pdf-shape-selection";
    outline.dataset.id = annotation.id;
    
    overlay.appendChild(outline);
    
    [
        "top-left",
        "top-right",
        "bottom-left",
        "bottom-right"
    ].forEach(name => {
        const handle = document.createElement("div");
        
        handle.className = "pdf-shape-handle";
        handle.dataset.handle = name;
        handle.dataset.id = annotation.id;
        
        overlay.appendChild(handle);
    });
    
    const rotateHandle = document.createElement("button");
    
    rotateHandle.type = "button";
    rotateHandle.className = "pdf-shape-rotate-handle";
    rotateHandle.dataset.id = annotation.id;
    rotateHandle.title = "Rotate shape";
    
    rotateHandle.setAttribute(
        "aria-label",
        "Rotate shape"
    );
    
    rotateHandle.innerHTML = getIcon("rotate-cw");
    
    overlay.appendChild(rotateHandle);
    
    this.layer.appendChild(overlay);
}

    destroy() {
        this.closeMode();

        this.layer?.removeEventListener(
            "pointerdown",
            this.handlePointerDown,
            true
        );

        this.layer?.removeEventListener(
            "pointermove",
            this.handlePointerMove,
            true
        );

        this.layer?.removeEventListener(
            "pointerup",
            this.handlePointerUp,
            true
        );

        this.layer?.removeEventListener(
            "pointercancel",
            this.handlePointerCancel,
            true
        );

        this.interaction?.destroy();
        this.renderer?.destroy();
        this.toolbarUI?.destroy();

        this.mainButton?.remove();

        this.layer?.querySelectorAll(
            ".pdf-shape-selection-overlay"
        ).forEach(element => element.remove());

        this.mainButton = null;
        this.toolbar = null;
        this.toolbarUI = null;
        this.interaction = null;
        this.renderer = null;
    }
}
