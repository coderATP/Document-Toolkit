
import { PdfShapeGeometry } from "./pdf-shape-geometry.js";

export class PdfShapeInteractionManager {

    constructor(manager) {
        this.manager = manager;
        this.dragState = null;
    }

    
handlePointerDown(event) {
    if (
        !this.manager.active ||
        !this.manager.app.document.pdfDocument
    ) {
        return;
    }

    const target = event.target;

    const rotateHandle = target.closest(
        ".pdf-shape-rotate-handle"
    );

    const resizeHandle = target.closest(
        ".pdf-shape-handle"
    );

    const selection = target.closest(
        ".pdf-shape-selection"
    );

    const hitArea = target.closest(
        ".pdf-shape-hit-area"
    );

    // Shape manipulation is only allowed in Select mode.
    if (!this.manager.selectMode) {
        if (
            rotateHandle ||
            resizeHandle ||
            selection ||
            hitArea
        ) {
            event.preventDefault();
            event.stopPropagation();
            return;
        }
    }

    // Rotate selected shape.
    if (rotateHandle) {
        event.preventDefault();
        event.stopPropagation();

        const annotation = this.manager.getShape(
            rotateHandle.dataset.id
        );

        if (
            annotation &&
            annotation.id === this.manager.selectedId
        ) {
            this.beginRotate(event, annotation);
        }

        return;
    }

    // Resize selected shape.
    if (resizeHandle) {
        event.preventDefault();
        event.stopPropagation();

        const annotation = this.manager.getShape(
            resizeHandle.dataset.id
        );

        if (
            annotation &&
            annotation.id === this.manager.selectedId
        ) {
            this.beginResize(
                event,
                annotation,
                resizeHandle.dataset.handle
            );
        }

        return;
    }

    // Move selected shape using its selection outline.
    if (selection) {
        event.preventDefault();
        event.stopPropagation();

        const annotation = this.manager.getShape(
            selection.dataset.id
        );

        if (
            annotation &&
            annotation.id === this.manager.selectedId
        ) {
            this.beginMove(event, annotation);
        }

        return;
    }

    // Tapping a shape only selects it.
    // It does not immediately start dragging.
    if (hitArea) {
        event.preventDefault();
        event.stopPropagation();

        const annotation = this.manager.getShape(
            hitArea.dataset.id
        );

        if (annotation) {
            this.manager.selectShape(annotation.id);
        }

        return;
    }

    if (
        target.closest("button, input, select, label")
    ) {
        return;
    }

    // Clear selection when tapping outside a selected shape.
    if (this.manager.selectedId) {
        this.manager.deselectShape();
    }

    // Select mode never creates shapes.
    if (this.manager.selectMode) {
        return;
    }

    if (
        event.button !== 0 &&
        event.pointerType === "mouse"
    ) {
        return;
    }

    event.preventDefault();
    event.stopPropagation();

    const point = this.manager.getViewportPoint(event);

    if (!point) {
        return;
    }

    this.manager.creating = true;
    this.manager.startPoint = point;
    this.manager.currentPoint = point;

    this.manager.capturePointer(event);
    this.manager.renderPreview();
}
 

    handlePointerMove(event) {
        if (event.pointerId !== this.manager.pointerId) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();

        const point = this.manager.getViewportPoint(event);

        if (!point) {
            return;
        }

        if (this.manager.creating) {
            this.manager.currentPoint = point;
            this.manager.renderPreview();
            return;
        }

        if (this.dragState) {
            this.update(point);
        }
    }

    handlePointerUp(event) {
        if (event.pointerId !== this.manager.pointerId) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();

        if (this.manager.creating) {
            this.manager.finishCreation();
        } else if (this.dragState) {
            this.finish();
        }

        this.manager.releasePointer();
    }

    handlePointerCancel(event) {
        if (event.pointerId !== this.manager.pointerId) {
            return;
        }

        this.manager.creating = false;
        this.manager.removePreview();

        this.cancel();
        this.manager.releasePointer();
    }

    beginMove(event, annotation) {
        const point = this.manager.getViewportPoint(event);

        if (!point) {
            return;
        }

        this.dragState = {
            type: "move",
            id: annotation.id,
            start: point,
            originalPoints: annotation.points.map(item => ({
                x: item.x,
                y: item.y
            })),
            originalBounds: { ...annotation.bounds }
        };

        this.manager.capturePointer(event);
    }

    beginRotate(event, annotation) {
        const point = this.manager.getViewportPoint(event);

        if (!point) {
            return;
        }

        const center = PdfShapeGeometry.getCenter(
            annotation.points
        );

        this.dragState = {
            type: "rotate",
            id: annotation.id,
            center,
            startAngle: this.getAngle(center, point),
            originalRotation: Number(annotation.rotation) || 0
        };

        this.manager.capturePointer(event);
    }

    beginResize(event, annotation, handle) {
        const point = this.manager.getViewportPoint(event);

        if (!point) {
            return;
        }

        const center = PdfShapeGeometry.getCenter(
            annotation.points
        );

        this.dragState = {
            type: "resize",
            id: annotation.id,
            handle,
            center,
            start: PdfShapeGeometry.rotatePoint(
                point,
                center,
                -(Number(annotation.rotation) || 0)
            ),
            originalBounds: { ...annotation.bounds }
        };

        this.manager.capturePointer(event);
    }

    getAngle(center, point) {
        return Math.atan2(
            point.y - center.y,
            point.x - center.x
        ) * 180 / Math.PI;
    }

    update(point) {
        const state = this.dragState;
        const annotation = this.manager.getShape(state.id);

        if (!annotation) {
            return;
        }

        if (state.type === "rotate") {
            const angle = this.getAngle(
                state.center,
                point
            );

            annotation.rotation =
                state.originalRotation +
                angle -
                state.startAngle;

        } else if (state.type === "move") {
            const dx = point.x - state.start.x;
            const dy = point.y - state.start.y;

            annotation.points = state.originalPoints.map(item => ({
                x: item.x + dx,
                y: item.y + dy
            }));

            annotation.bounds = {
                x1: state.originalBounds.x1 + dx,
                y1: state.originalBounds.y1 + dy,
                x2: state.originalBounds.x2 + dx,
                y2: state.originalBounds.y2 + dy
            };

        } else if (state.type === "resize") {
            this.resize(annotation, state, point);
        }

        this.manager.renderAnnotations();
        this.manager.renderSelectionControls();
    }

    resize(annotation, state, point) {
        const currentPoint = PdfShapeGeometry.rotatePoint(
            point,
            state.center,
            -(Number(annotation.rotation) || 0)
        );

        const dx = currentPoint.x - state.start.x;
        const dy = currentPoint.y - state.start.y;

        const bounds = { ...state.originalBounds };
        const handle = state.handle;

        if (handle.includes("left")) {
            bounds.x1 += dx;
        }

        if (handle.includes("right")) {
            bounds.x2 += dx;
        }

        if (handle.includes("top")) {
            bounds.y1 += dy;
        }

        if (handle.includes("bottom")) {
            bounds.y2 += dy;
        }

        if (bounds.x1 > bounds.x2) {
            [bounds.x1, bounds.x2] = [
                bounds.x2,
                bounds.x1
            ];
        }

        if (bounds.y1 > bounds.y2) {
            [bounds.y1, bounds.y2] = [
                bounds.y2,
                bounds.y1
            ];
        }

        if (
            bounds.x2 - bounds.x1 < 2 ||
            bounds.y2 - bounds.y1 < 2
        ) {
            return;
        }

        annotation.bounds = bounds;

        annotation.points = PdfShapeGeometry.createPoints(
            annotation.shapeType,
            bounds
        );
    }

    finish() {
        this.dragState = null;

        this.manager.renderAnnotations();
        this.manager.renderSelectionControls();
    }

    cancel() {
        this.dragState = null;

        this.manager.renderAnnotations();
        this.manager.renderSelectionControls();
    }

    destroy() {
        this.dragState = null;
    }
}
