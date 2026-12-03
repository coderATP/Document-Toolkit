
export class PdfDrawingInteractionManager {

    constructor(drawingManager) {
    this.manager = drawingManager;

    this.layer = null;

    this.isDrawing = false;
    this.activePoints = [];
    this.previewSvg = null;
    this.pointerId = null;

    // Selected drawing drag state
    this.isDragging = false;
    this.dragPointerId = null;
    this.dragStartPoint = null;
    this.dragOriginalPoints = [];
    this.dragPreviewSvg = null;
this.lastDragPoint = null;

    this.handlePointerDown =
        this.handlePointerDown.bind(this);

    this.handlePointerMove =
        this.handlePointerMove.bind(this);

    this.handlePointerUp =
        this.handlePointerUp.bind(this);

    this.handlePointerCancel =
        this.handlePointerCancel.bind(this);

    this.handleDocumentPointerDown =
        this.handleDocumentPointerDown.bind(this);
        this.handleDocumentDragMove =
    this.handleDocumentDragMove.bind(this);

this.handleDocumentDragEnd =
    this.handleDocumentDragEnd.bind(this);
}


    initialize() {
        this.layer = this.manager.layer;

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

        this.layer.addEventListener(
            "lostpointercapture",
            this.handlePointerCancel
        );

        document.addEventListener(
            "pointerdown",
            this.handleDocumentPointerDown,
            true
        );
    }


    
handleDocumentPointerDown(event) {
    const selection =
        this.manager.selectionManager;

    if (!selection.hasSelection()) {
        return;
    }

    if (
        this.manager.toolbar &&
        this.manager.toolbar.contains(event.target)
    ) {
        return;
    }

    if (this.isColorPickerInteraction(event)) {
        return;
    }

    if (this.layer.contains(event.target)) {
        return;
    }

    selection.deselect();
}


isColorPickerInteraction(event) {
    const pickerElement =
        this.manager.colorPicker?.element;

    const eventPath =
        typeof event.composedPath === "function"
            ? event.composedPath()
            : [];

    if (
        pickerElement &&
        (
            pickerElement.contains(event.target) ||
            eventPath.includes(pickerElement)
        )
    ) {
        return true;
    }

    const target = event.target;

    if (
        target &&
        typeof target.closest === "function" &&
        target.closest(
            '[class*="color-picker"], [data-color-picker]'
        )
    ) {
        return true;
    }

    return false;
}
 


   handlePointerDown(event) {
    const manager = this.manager;
    
    if (!manager.app.document.pdfDocument) {
        return;
    }
    
    if (
        event.pointerType === "mouse" &&
        event.button !== 0
    ) {
        return;
    }
    
    const target = event.target;
    
    if (
        target &&
        typeof target.closest === "function" &&
        target.closest(
            "button, input, label, .pdf-text-move, .pdf-text-resize, .pdf-text-rotate"
        )
    ) {
        return;
    }
    
    if (manager.isSelectActive) {
        event.preventDefault();
        event.stopPropagation();
        
        const point = this.getPointerPosition(event);
        
        if (!point) {
            return;
        }
        
        manager.selectionManager.selectAt(point);
        
        if (!manager.selectionManager.hasSelection()) {
            return;
        }
        
        this.startDragging(event, point);
        
        return;
    }
    
    if (!manager.isPenActive) {
        return;
    }
    
    event.preventDefault();
    event.stopPropagation();
    
    const point = this.getPointerPosition(event);
    
    if (!point) {
        return;
    }
    
    if (manager.isErasing) {
        this.eraseStrokeAt(point);
        return;
    }
    
    if (manager.app.selection) {
        manager.app.selection.clear();
    }
    
    this.isDrawing = true;
    this.pointerId = event.pointerId;
    this.activePoints = [point];
    
    try {
        this.layer.setPointerCapture(event.pointerId);
    } catch (error) {
        // Continue without pointer capture.
    }
    
    this.createPreview();
    this.updatePreview();
}
startDragging(event, point) {
    const annotation =
        this.manager.selectionManager.getSelectedAnnotation();
    
    if (
        !annotation ||
        !Array.isArray(annotation.points) ||
        annotation.points.length === 0
    ) {
        return;
    }
    
    this.isDragging = true;
    this.dragPointerId = event.pointerId;
    
    this.dragStartPoint = {
        x: point.x,
        y: point.y
    };
    
    this.dragOriginalPoints =
        annotation.points.map(point => ({
            x: point.x,
            y: point.y
        }));
    
    this.createDragPreview(annotation);
    
    // Hide the original drawing immediately.
    this.manager.renderDrawingAnnotations();
    
    // Track movement at document level for a continuous drag.
    document.addEventListener(
        "pointermove",
        this.handleDocumentDragMove,
        true
    );
    
    document.addEventListener(
        "pointerup",
        this.handleDocumentDragEnd,
        true
    );
    
    document.addEventListener(
        "pointercancel",
        this.handleDocumentDragEnd,
        true
    );
    
    try {
        this.layer.setPointerCapture(event.pointerId);
    } catch (error) {
        // Document listeners still track the drag.
    }
}
createDragPreview(annotation) {
    this.removeDragPreview();

    const viewport =
        this.manager.getCurrentViewport();

    if (!viewport) {
        return;
    }

    this.dragPreviewSvg =
        document.createElementNS(
            "http://www.w3.org/2000/svg",
            "svg"
        );

    this.dragPreviewSvg.classList.add(
        "pdf-drawing-drag-preview"
    );

    Object.assign(this.dragPreviewSvg.style, {
        position: "absolute",
        left: "0",
        top: "0",
        width: "100%",
        height: "100%",
        overflow: "visible",
        pointerEvents: "none",
        zIndex: "5"
    });

    const path =
        document.createElementNS(
            "http://www.w3.org/2000/svg",
            "path"
        );

    path.setAttribute("fill", "none");
    path.setAttribute(
        "stroke",
        annotation.color || "#123B78"
    );

    path.setAttribute(
        "stroke-width",
        String(
            (annotation.thickness || 3) *
            viewport.scale
        )
    );

    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");

    path.setAttribute(
        "opacity",
        String(annotation.opacity ?? 1)
    );

    this.dragPreviewSvg.appendChild(path);
    this.layer.appendChild(this.dragPreviewSvg);

    this.updateDragPreview(0, 0);
}


updateDragPreview(deltaX, deltaY) {
    if (!this.dragPreviewSvg) {
        return;
    }

    const viewport =
        this.manager.getCurrentViewport();

    if (!viewport) {
        return;
    }

    const movedPoints =
        this.dragOriginalPoints.map(point => ({
            x: point.x + deltaX,
            y: point.y + deltaY
        }));

    const pathData =
        this.manager.renderer.createPathData(
            movedPoints,
            viewport
        );

    const path =
        this.dragPreviewSvg.querySelector("path");

    if (path) {
        path.setAttribute("d", pathData);
    }
}


removeDragPreview() {
    if (this.dragPreviewSvg) {
        this.dragPreviewSvg.remove();
        this.dragPreviewSvg = null;
    }
}


handleDocumentDragMove(event) {
    if (
        !this.isDragging ||
        event.pointerId !== this.dragPointerId
    ) {
        return;
    }

    event.preventDefault();

    this.updateDragging(event);
}


handleDocumentDragEnd(event) {
    if (
        !this.isDragging ||
        event.pointerId !== this.dragPointerId
    ) {
        return;
    }

    event.preventDefault();

    if (event.type === "pointerup") {
        this.updateDragging(event);
    }

    this.finishDragging();
}


   handlePointerMove(event) {
    if (this.isDragging) {
        return;
    }

    if (
        !this.isDrawing ||
        event.pointerId !== this.pointerId
    ) {
        return;
    }

    event.preventDefault();
    event.stopPropagation();

    const point = this.getPointerPosition(event);

    if (!point) {
        return;
    }

    const previous =
        this.activePoints[this.activePoints.length - 1];

    if (
        Math.hypot(
            point.x - previous.x,
            point.y - previous.y
        ) < 0.5
    ) {
        return;
    }

    this.activePoints.push(point);
    this.updatePreview();
} 

updateDragging(event) {
    const currentPoint =
        this.getPointerPosition(event);
    
    if (
        !currentPoint ||
        !this.dragStartPoint ||
        this.dragOriginalPoints.length === 0
    ) {
        return;
    }
    
    this.lastDragPoint = {
        x: currentPoint.x,
        y: currentPoint.y
    };
    
    const deltaX =
        currentPoint.x - this.dragStartPoint.x;
    
    const deltaY =
        currentPoint.y - this.dragStartPoint.y;
    
    this.updateDragPreview(deltaX, deltaY);
}

finishDragging() {
    if (!this.isDragging) {
        return;
    }

    const annotation =
        this.manager.selectionManager.getSelectedAnnotation();

    if (
        annotation &&
        this.dragStartPoint &&
        this.dragOriginalPoints.length > 0
    ) {
        // Read the final preview position from the last pointer event
        // already processed by updateDragging.
        const path =
            this.dragPreviewSvg?.querySelector("path");

        if (path) {
            const viewport =
                this.manager.getCurrentViewport();

            if (viewport) {
                const finalPoint =
                    this.lastDragPoint;

                if (finalPoint) {
                    const deltaX =
                        finalPoint.x - this.dragStartPoint.x;

                    const deltaY =
                        finalPoint.y - this.dragStartPoint.y;

                    annotation.points =
                        this.dragOriginalPoints.map(point => ({
                            x: point.x + deltaX,
                            y: point.y + deltaY
                        }));
                }
            }
        }
    }

    this.isDragging = false;

    document.removeEventListener(
        "pointermove",
        this.handleDocumentDragMove,
        true
    );

    document.removeEventListener(
        "pointerup",
        this.handleDocumentDragEnd,
        true
    );

    document.removeEventListener(
        "pointercancel",
        this.handleDocumentDragEnd,
        true
    );

    if (
        this.dragPointerId !== null &&
        this.layer
    ) {
        try {
            if (
                this.layer.hasPointerCapture(
                    this.dragPointerId
                )
            ) {
                this.layer.releasePointerCapture(
                    this.dragPointerId
                );
            }
        } catch (error) {
            // Ignore unavailable pointer capture.
        }
    }

    this.removeDragPreview();

    this.dragPointerId = null;
    this.dragStartPoint = null;
    this.dragOriginalPoints = [];
    this.lastDragPoint = null;

    // Render the stored drawing at its final position.
    this.manager.renderDrawingAnnotations();
}

handlePointerUp(event) {
    if (
        this.isDragging &&
        event.pointerId === this.dragPointerId
    ) {
        event.preventDefault();
        event.stopPropagation();
        
        this.updateDragging(event);
        this.finishDragging();
        
        return;
    }
    
    if (
        !this.isDrawing ||
        event.pointerId !== this.pointerId
    ) {
        return;
    }
    
    event.preventDefault();
    event.stopPropagation();
    
    this.finishCurrentStroke();
}


   handlePointerCancel(event) {
    if (
        this.isDragging &&
        (
            this.dragPointerId === null ||
            event.pointerId === this.dragPointerId
        )
    ) {
        this.finishDragging();
    }
    
    if (
        this.isDrawing &&
        (
            this.pointerId === null ||
            event.pointerId === this.pointerId
        )
    ) {
        this.cancelCurrentStroke();
    }
}


    getPointerPosition(event) {
        const viewport =
            this.manager.getCurrentViewport();

        if (!viewport) {
            return null;
        }

        const rect = this.layer.getBoundingClientRect();

        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;

        const pdfPoint =
            viewport.convertToPdfPoint(x, y);

        return {
            x: pdfPoint[0],
            y: pdfPoint[1]
        };
    }


    finishCurrentStroke() {
        const manager = this.manager;

        if (
            !this.isDrawing ||
            this.activePoints.length === 0
        ) {
            this.cancelCurrentStroke();
            return;
        }

        const pageNumber = manager.getCurrentPage();
        const viewport = manager.getCurrentViewport();

        if (!pageNumber || !viewport) {
            this.cancelCurrentStroke();
            return;
        }

        const annotation = {
            type: "drawing",
            points: [...this.activePoints],
            color: manager.color,
            thickness: manager.thickness / viewport.scale,
            opacity: 1
        };

        this.cancelCurrentStroke();

        manager.annotations.addAnnotation(
            pageNumber,
            annotation
        );

        manager.renderDrawingAnnotations();
    }


    cancelCurrentStroke() {
        this.isDrawing = false;

        if (
            this.pointerId !== null &&
            this.layer
        ) {
            try {
                if (
                    this.layer.hasPointerCapture(this.pointerId)
                ) {
                    this.layer.releasePointerCapture(
                        this.pointerId
                    );
                }
            } catch (error) {
                // Ignore unavailable pointer capture.
            }
        }

        this.pointerId = null;
        this.activePoints = [];

        if (this.previewSvg) {
            this.previewSvg.remove();
            this.previewSvg = null;
        }
    }


    createPreview() {
        this.previewSvg =
            document.createElementNS(
                "http://www.w3.org/2000/svg",
                "svg"
            );

        this.previewSvg.classList.add(
            "pdf-drawing-preview"
        );

        Object.assign(this.previewSvg.style, {
            position: "absolute",
            left: "0",
            top: "0",
            width: "100%",
            height: "100%",
            overflow: "visible",
            pointerEvents: "none",
            zIndex: "10"
        });

        const path =
            document.createElementNS(
                "http://www.w3.org/2000/svg",
                "path"
            );

        path.setAttribute("fill", "none");
        path.setAttribute("stroke", this.manager.color);

        path.setAttribute(
            "stroke-width",
            String(this.manager.thickness)
        );

        path.setAttribute("stroke-linecap", "round");
        path.setAttribute("stroke-linejoin", "round");

        this.previewSvg.appendChild(path);
        this.layer.appendChild(this.previewSvg);
    }


    updatePreview() {
        if (
            !this.previewSvg ||
            this.activePoints.length === 0
        ) {
            return;
        }

        const viewport =
            this.manager.getCurrentViewport();

        if (!viewport) {
            return;
        }

        const pathData = this.createPathData(
            this.activePoints,
            viewport
        );

        const path = this.previewSvg.querySelector("path");

        path.setAttribute("d", pathData);
        path.setAttribute("stroke", this.manager.color);

        path.setAttribute(
            "stroke-width",
            String(this.manager.thickness)
        );
    }


    createPathData(points, viewport) {
        return points.map((point, index) => {
            const screenPoint =
                viewport.convertToViewportPoint(
                    point.x,
                    point.y
                );

            return (
                (index === 0 ? "M" : "L") +
                screenPoint[0] +
                " " +
                screenPoint[1]
            );
        }).join(" ");
    }


    eraseStrokeAt(point) {
        const manager = this.manager;

        const pageNumber = manager.getCurrentPage();
        const viewport = manager.getCurrentViewport();

        if (!pageNumber || !viewport) {
            return;
        }

        const annotations =
            manager.annotations.getPageAnnotations(pageNumber);

        const tolerance = 10 / viewport.scale;

        for (let i = annotations.length - 1; i >= 0; i--) {
            const annotation = annotations[i];

            if (
                annotation.type !== "drawing" ||
                !Array.isArray(annotation.points)
            ) {
                continue;
            }

            const strokeTolerance =
                tolerance +
                (annotation.thickness || 0) / 2;

            if (
                this.distanceToStroke(
                    point,
                    annotation.points
                ) <= strokeTolerance
            ) {
                manager.selectionManager.clearIfMatches(
                    annotation.id
                );

                manager.annotations.removeAnnotation(
                    pageNumber,
                    annotation.id
                );

                manager.renderDrawingAnnotations();
                return;
            }
        }
    }


    distanceToStroke(point, points) {
        if (
            !Array.isArray(points) ||
            points.length === 0
        ) {
            return Infinity;
        }

        if (points.length === 1) {
            return Math.hypot(
                point.x - points[0].x,
                point.y - points[0].y
            );
        }

        let minimumDistance = Infinity;

        for (let i = 0; i < points.length - 1; i++) {
            const start = points[i];
            const end = points[i + 1];

            const dx = end.x - start.x;
            const dy = end.y - start.y;

            const lengthSquared =
                dx * dx + dy * dy;

            let t = 0;

            if (lengthSquared > 0) {
                t = (
                    (point.x - start.x) * dx +
                    (point.y - start.y) * dy
                ) / lengthSquared;
            }

            t = Math.max(0, Math.min(1, t));

            const closestX = start.x + t * dx;
            const closestY = start.y + t * dy;

            minimumDistance = Math.min(
                minimumDistance,
                Math.hypot(
                    point.x - closestX,
                    point.y - closestY
                )
            );
        }

        return minimumDistance;
    }


    destroy() {
    this.cancelCurrentStroke();
    this.finishDragging();

    if (!this.layer) {
        return;
    }

    this.layer.removeEventListener(
        "pointerdown",
        this.handlePointerDown,
        true
    );

    this.layer.removeEventListener(
        "pointermove",
        this.handlePointerMove,
        true
    );

    this.layer.removeEventListener(
        "pointerup",
        this.handlePointerUp,
        true
    );

    this.layer.removeEventListener(
        "pointercancel",
        this.handlePointerCancel,
        true
    );

    this.layer.removeEventListener(
        "lostpointercapture",
        this.handlePointerCancel
    );

    document.removeEventListener(
        "pointerdown",
        this.handleDocumentPointerDown,
        true
    );
}
}
