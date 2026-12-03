import { PdfUtils } from "./config.js";

export class PdfOperations {

    constructor(app) {
        this.app = app;
    }

    get document() {
        return this.app.document;
    }

    async merge(files) {
        if (!files || files.length < 2) {
            throw new Error("Add at least two PDF files.");
        }

        this.app.ui.showLoading("Merging PDFs...");

        try {
            const mergedPdf = await PDFLib.PDFDocument.create();

            for (const file of files) {
                const bytes = await file.arrayBuffer();
                const sourcePdf = await PDFLib.PDFDocument.load(bytes);

                const copiedPages = await mergedPdf.copyPages(
                    sourcePdf,
                    sourcePdf.getPageIndices()
                );

                copiedPages.forEach(page => mergedPdf.addPage(page));
            }

            const mergedBytes = await mergedPdf.save();

            PdfUtils.createDownload(mergedBytes, "merged.pdf");
            this.app.ui.setStatus("PDFs merged");

        } finally {
            this.app.ui.hideLoading();
        }
    }

    async extract(rangeText) {
        if (!this.document.hasDocument) {
            throw new Error("Open a PDF first.");
        }

        const pageIndexes = PdfUtils.parsePageRanges(
            rangeText,
            this.document.totalPages
        );

        this.app.ui.showLoading("Extracting pages...");

        try {
            const sourcePdf = await PDFLib.PDFDocument.load(
                this.document.workingBytes
            );

            const outputPdf = await PDFLib.PDFDocument.create();

            const pages = await outputPdf.copyPages(
                sourcePdf,
                pageIndexes
            );

            pages.forEach(page => outputPdf.addPage(page));

            const outputBytes = await outputPdf.save();

            const baseName = PdfUtils.getSafeFilename(
                this.document.fileName
            );

            PdfUtils.createDownload(
                outputBytes,
                baseName + "-extracted.pdf"
            );

            this.app.ui.setStatus("Pages extracted");

        } finally {
            this.app.ui.hideLoading();
        }
    }

    async rotate(direction) {
        const pageIndex = this.document.currentPage - 1;

        await this.modifyCurrentDocument(
            "Rotating page...",
            async function(pdf) {
                const page = pdf.getPage(pageIndex);

                const currentRotation = page.getRotation().angle;

                const newRotation =
                    (currentRotation + direction + 360) % 360;

                page.setRotation(PDFLib.degrees(newRotation));
            }
        );

        this.app.ui.setStatus("Page rotated");
    }

    async deleteCurrentPage() {
        if (this.document.totalPages <= 1) {
            throw new Error(
                "A PDF must contain at least one page."
            );
        }

        const pageIndex = this.document.currentPage - 1;

        await this.modifyCurrentDocument(
            "Deleting page...",
            async function(pdf) {
                pdf.removePage(pageIndex);
            }
        );

        this.app.annotations.deletePageAndShift(pageIndex + 1);

        this.app.annotations.syncLayer(
            this.document.currentPage,
            this.app.renderer.currentViewport
        );

        this.app.ui.setStatus("Page deleted");
    }

    async moveCurrentPage(direction) {
        const currentIndex = this.document.currentPage - 1;
        const targetIndex = currentIndex + direction;

        if (
            targetIndex < 0 ||
            targetIndex >= this.document.totalPages
        ) {
            return;
        }

        this.app.ui.showLoading("Reordering pages...");

        try {
            const sourcePdf = await PDFLib.PDFDocument.load(
                this.document.workingBytes
            );

            const outputPdf = await PDFLib.PDFDocument.create();

            const pageIndexes = sourcePdf.getPageIndices();

            const temporary = pageIndexes[currentIndex];

            pageIndexes[currentIndex] = pageIndexes[targetIndex];
            pageIndexes[targetIndex] = temporary;

            const copiedPages = await outputPdf.copyPages(
                sourcePdf,
                pageIndexes
            );

            copiedPages.forEach(page => outputPdf.addPage(page));

            const outputBytes = await outputPdf.save();

            await this.applyModifiedBytes(
                outputBytes,
                targetIndex + 1
            );

            this.app.annotations.movePage(
                currentIndex + 1,
                targetIndex + 1
            );

            this.app.annotations.syncLayer(
                this.document.currentPage,
                this.app.renderer.currentViewport
            );

            this.app.ui.setStatus("Pages reordered");

        } finally {
            this.app.ui.hideLoading();
        }
    }
    
    
    async applyExistingTextEdits(pdf) {
        const editor = this.app.existingTextEditor;

        if (!editor?.model) {
            return;
        }

        // Commit the paragraph currently being edited.
        editor.regions?.finishEditing();

        const targets = editor.model.getAllTargets().filter(
            target => target.modified
        );

        if (!targets.length) {
            return;
        }

        const embeddedFonts = new Map();

        for (const target of targets) {
            const pageIndex = target.pageNumber - 1;

            if (
                pageIndex < 0 ||
                pageIndex >= pdf.getPageCount()
            ) {
                continue;
            }

            const page = pdf.getPage(pageIndex);

            const originalItems =
                target.original?.items || [];

            const points = originalItems.flatMap(item =>
                Array.isArray(item.pdfQuad)
                    ? item.pdfQuad
                    : []
            );

            if (!points.length) {
                console.warn(
                    "[Edit PDF] Missing original paragraph coordinates:",
                    target.id
                );
                continue;
            }

            const xs = points.map(point => point.x);
            const ys = points.map(point => point.y);

            const padding = 1.5;

            const left = Math.min(...xs) - padding;
            const right = Math.max(...xs) + padding;
            const bottom = Math.min(...ys) - padding;
            const top = Math.max(...ys) + padding;

            const boxWidth = Math.max(1, right - left);
            const boxHeight = Math.max(1, top - bottom);

            /*
             * Cover the original paragraph.
             *
             * This is a visual replacement, not secure
             * removal of the original PDF text operators.
             */
            page.drawRectangle({
                x: left,
                y: bottom,
                width: boxWidth,
                height: boxHeight,
                color: PDFLib.rgb(1, 1, 1),
                borderWidth: 0
            });

            if (target.deleted || !target.currentText.trim()) {
                continue;
            }

            const format = target.format || {};

            const fontSize = Math.max(
                1,
                Number(format.fontSize) ||
                Number(target.fontSize) ||
                12
            );

            const font = await this.getExistingTextFont(
                pdf,
                format,
                embeddedFonts
            );

            const textColor = this.getPdfColor(
                format.color,
                "#000000"
            );

            const maxWidth = Math.max(
                1,
                boxWidth - padding * 2
            );

            const lines = this.wrapText(
                target.currentText,
                font,
                fontSize,
                maxWidth
            );

            /*
             * Find the original first-line baseline.
             */
            const firstLine =
                target.original.lines?.[0];

            const firstEntry =
                firstLine?.items?.[0];

            const firstItem =
                firstEntry?.original || originalItems[0];

            const transform = firstItem?.transform || [];

            let baselineX = Number(transform[4]);
            let baselineY = Number(transform[5]);

            if (
                !Number.isFinite(baselineX) ||
                !Number.isFinite(baselineY)
            ) {
                baselineX = left + padding;
                baselineY = bottom + padding + fontSize;
            }

            const angle =
                Number(firstItem?.angle) || 0;

            /*
             * Estimate original line spacing from the
             * paragraph's extracted line baselines.
             */
            const baselinePositions = [];

            for (const line of target.original.lines || []) {
                const entry = line.items?.[0];
                const item = entry?.original;
                const itemTransform = item?.transform;

                if (
                    itemTransform &&
                    Number.isFinite(Number(itemTransform[5]))
                ) {
                    baselinePositions.push(
                        Number(itemTransform[5])
                    );
                }
            }

            const lineGaps = [];

            for (
                let index = 1;
                index < baselinePositions.length;
                index++
            ) {
                const gap = Math.abs(
                    baselinePositions[index] -
                    baselinePositions[index - 1]
                );

                if (gap > 0) {
                    lineGaps.push(gap);
                }
            }

            lineGaps.sort((a, b) => a - b);

            const lineHeight = lineGaps.length
                ? lineGaps[
                    Math.floor(lineGaps.length / 2)
                ]
                : fontSize * 1.2;

            const radians = angle * Math.PI / 180;

            const alignment =
                format.textAlign || "left";

            for (let index = 0; index < lines.length; index++) {
                const line = lines[index];

                const lineWidth =
                    font.widthOfTextAtSize(line, fontSize);

                let x = baselineX;
                let y = baselineY;

                /*
                 * Move each following line down along
                 * the paragraph's perpendicular direction.
                 */
                x += Math.sin(radians) * lineHeight * index;
                y -= Math.cos(radians) * lineHeight * index;

                if (alignment === "center") {
                    x += (boxWidth - lineWidth) / 2;
                } else if (alignment === "right") {
                    x += boxWidth - lineWidth;
                }

                page.drawText(line, {
                    x,
                    y,
                    size: fontSize,
                    font,
                    color: textColor,
                    rotate: PDFLib.degrees(angle)
                });

                if (format.underline) {
                    page.drawLine({
                        start: {
                            x,
                            y: y - fontSize * 0.12
                        },
                        end: {
                            x: x + lineWidth,
                            y: y - fontSize * 0.12
                        },
                        thickness: Math.max(0.5, fontSize * 0.05),
                        color: textColor
                    });
                }

                if (
                    format.strikethrough ||
                    format.doubleStrikethrough
                ) {
                    const strikeY =
                        y + fontSize * 0.3;

                    page.drawLine({
                        start: { x, y: strikeY },
                        end: {
                            x: x + lineWidth,
                            y: strikeY
                        },
                        thickness: Math.max(0.5, fontSize * 0.05),
                        color: textColor
                    });

                    if (format.doubleStrikethrough) {
                        const secondY =
                            y + fontSize * 0.43;

                        page.drawLine({
                            start: { x, y: secondY },
                            end: {
                                x: x + lineWidth,
                                y: secondY
                            },
                            thickness: Math.max(0.5, fontSize * 0.05),
                            color: textColor
                        });
                    }
                }
            }
        }
    }

    async getExistingTextFont(pdf, format, cache) {
        const family = String(
            format.fontFamily || "Arial"
        ).toLowerCase();

        let fontFamily = "Helvetica";

        if (
            family.includes("times") ||
            family.includes("georgia")
        ) {
            fontFamily = "TimesRoman";
        } else if (
            family.includes("courier") ||
            family.includes("mono")
        ) {
            fontFamily = "Courier";
        }

        const bold = Boolean(format.bold);
        const italic = Boolean(format.italic);

        let fontName = fontFamily;

        if (fontFamily === "Helvetica") {
            if (bold && italic) {
                fontName = "HelveticaBoldOblique";
            } else if (bold) {
                fontName = "HelveticaBold";
            } else if (italic) {
                fontName = "HelveticaOblique";
            }
        } else if (fontFamily === "TimesRoman") {
            if (bold && italic) {
                fontName = "TimesRomanBoldItalic";
            } else if (bold) {
                fontName = "TimesRomanBold";
            } else if (italic) {
                fontName = "TimesRomanItalic";
            }
        } else if (fontFamily === "Courier") {
            if (bold && italic) {
                fontName = "CourierBoldOblique";
            } else if (bold) {
                fontName = "CourierBold";
            } else if (italic) {
                fontName = "CourierOblique";
            }
        }

        if (!cache.has(fontName)) {
            const standardFont =
                PDFLib.StandardFonts[fontName];

            if (!standardFont) {
                throw new Error(
                    "Unsupported PDF font: " + fontName
                );
            }

            cache.set(
                fontName,
                await pdf.embedFont(standardFont)
            );
        }

        return cache.get(fontName);
    }


    async modifyCurrentDocument(message, modification) {
        if (!this.document.hasDocument) {
            throw new Error("Open a PDF first.");
        }

        this.app.ui.showLoading(message);

        try {
            const pdf = await PDFLib.PDFDocument.load(
                this.document.workingBytes
            );

            await modification(pdf);

            const bytes = await pdf.save();

            await this.applyModifiedBytes(
                bytes,
                this.document.currentPage
            );

        } finally {
            this.app.ui.hideLoading();
        }
    }

    async applyModifiedBytes(bytes, preferredPage) {
        const pdf = await PDFLib.PDFDocument.load(bytes);
        const totalPages = pdf.getPageCount();

        const pageNumber = Math.min(
            Math.max(1, preferredPage),
            totalPages
        );

        await this.document.reloadWorkingDocument(bytes);
        await this.document.goToPage(pageNumber);

        this.app.ui.updateControls();
    }
    

createPdfShapePath(points) {
    if (!points || points.length < 2) {
        return "";
    }

    return points.map((point, index) => {
        return (
            `${index === 0 ? "M" : "L"} ` +
            `${point.x} ${point.y}`
        );
    }).join(" ") + " Z";
}


drawShape(page, annotation) {
    const points = annotation.points || [];

    if (points.length < 2) {
        return;
    }

    const color = this.getPdfColor(
        annotation.color,
        "#123B78"
    );

    const thickness = Math.max(
        0.1,
        Number(annotation.thickness) || 2
    );

    const opacity = Math.max(
        0,
        Math.min(1, Number(annotation.opacity ?? 1))
    );

    const closed = !["line", "arrow"].includes(
        annotation.shapeType
    );

    const rotation = Number(annotation.rotation) || 0;

    const xs = points.map(point => point.x);
    const ys = points.map(point => point.y);

    const center = {
        x: (Math.min(...xs) + Math.max(...xs)) / 2,
        y: (Math.min(...ys) + Math.max(...ys)) / 2
    };

    const radians = rotation * Math.PI / 180;

    const rotatedPoints = points.map(point => {
        const dx = point.x - center.x;
        const dy = point.y - center.y;

        return {
            x: center.x +
                dx * Math.cos(radians) -
                dy * Math.sin(radians),

            y: center.y +
                dx * Math.sin(radians) +
                dy * Math.cos(radians)
        };
    });

    const hasFill =
        closed &&
        typeof annotation.fillColor === "string" &&
        /^#[0-9a-f]{6}$/i.test(annotation.fillColor);

    if (closed) {
        const fillOptions = hasFill
            ? {
                color: this.getPdfColor(
                    annotation.fillColor,
                    "#FFFFFF"
                ),
                opacity: Math.max(
                    0,
                    Math.min(1, Number(annotation.fillOpacity ?? 1))
                )
            }
            : {};

        page.drawSvgPath(
            this.createPdfShapePath(rotatedPoints),
            {
                ...fillOptions,
                borderColor: color,
                borderWidth: thickness,
                borderOpacity: opacity
            }
        );

        return;
    }

    for (let index = 1; index < rotatedPoints.length; index++) {
        page.drawLine({
            start: rotatedPoints[index - 1],
            end: rotatedPoints[index],
            thickness,
            color,
            opacity
        });
    }
}
 

createPdfShapePath(points) {
    if (!points.length) {
        return "";
    }

    return points.map((point, index) => {
        return `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`;
    }).join(" ") + " Z";
}


    getPdfColor(value, fallback) {
        if (
            typeof value !== "string" ||
            !/^#[0-9a-f]{6}$/i.test(value)
        ) {
            value = fallback;
        }

        const hex = value.substring(1);

        return PDFLib.rgb(
            parseInt(hex.substring(0, 2), 16) / 255,
            parseInt(hex.substring(2, 4), 16) / 255,
            parseInt(hex.substring(4, 6), 16) / 255
        );
    }

    wrapText(text, font, fontSize, maxWidth) {
        const paragraphs = text.split(/\r\n|\r|\n/);
        const lines = [];

        paragraphs.forEach(paragraph => {
            if (paragraph.length === 0) {
                lines.push("");
                return;
            }

            if (!maxWidth || maxWidth <= 0) {
                lines.push(paragraph);
                return;
            }

            const words = paragraph.split(" ");
            let currentLine = "";

            words.forEach(word => {
                const candidate = currentLine
                    ? currentLine + " " + word
                    : word;

                const candidateWidth =
                    font.widthOfTextAtSize(candidate, fontSize);

                if (currentLine && candidateWidth > maxWidth) {
                    lines.push(currentLine);
                    currentLine = word;
                } else {
                    currentLine = candidate;
                }
            });

            lines.push(currentLine);
        });

        return lines;
    }

    drawHighlight(page, annotation) {
        const highlightColor = this.getPdfColor(
            annotation.color,
            "#ffeb3b"
        );

        const opacity = Math.max(
            0,
            Math.min(1, Number(annotation.opacity ?? 0.7))
        );

        for (const rectangle of annotation.rectangles || []) {
            page.drawRectangle({
                x: rectangle.x,
                y: rectangle.y,
                width: rectangle.width,
                height: rectangle.height,
                color: highlightColor,
                opacity: opacity,
                borderWidth: 0
            });
        }
    }

    drawFreehand(page, annotation) {
        const points = annotation.points || [];

        if (points.length < 2) {
            return;
        }

        const color = this.getPdfColor(
            annotation.color,
            "#123B78"
        );

        const thickness = Math.max(
            0.1,
            Number(annotation.thickness) || 3
        );

        const opacity = Math.max(
            0,
            Math.min(1, Number(annotation.opacity ?? 1))
        );

        for (let index = 1; index < points.length; index++) {
            const start = points[index - 1];
            const end = points[index];

            page.drawLine({
                start: {
                    x: start.x,
                    y: start.y
                },
                end: {
                    x: end.x,
                    y: end.y
                },
                thickness: thickness,
                color: color,
                opacity: opacity
            });
        }
    }
    
drawTextMarkup(page, annotation) {
    const segments = annotation.segments || [];

    if (segments.length === 0) {
        return;
    }

    const color = this.getPdfColor(
        annotation.color,
        "#123B78"
    );

    const thickness = Math.max(
        0.1,
        Number(annotation.thickness) || 1
    );

    for (const segment of segments) {
        page.drawLine({
            start: {
                x: segment.x1,
                y: segment.y1
            },
            end: {
                x: segment.x2,
                y: segment.y2
            },
            thickness: thickness,
            color: color
        });
    }
}


   
    async downloadCurrentDocument() {
        if (!this.document.hasDocument) {
            return;
        }

        this.app.ui.showLoading("Preparing PDF...");

        try {
            if (this.app.annotations.selectedId) {
                this.app.annotations.finalizeSelectedAnnotation();
            }

            // Commit any paragraph currently being edited.
            this.app.existingTextEditor?.regions.finishEditing();

            const pdf = await PDFLib.PDFDocument.load(
                this.document.workingBytes
            );

            /*
             * Apply existing-text replacements first.
             * Other annotations are drawn afterward.
             */
            await this.applyExistingTextEdits(pdf);

            const annotations =
                this.app.annotations.getAllAnnotations();

            const regularFont = await pdf.embedFont(
                PDFLib.StandardFonts.Helvetica
            );

            const boldFont = await pdf.embedFont(
                PDFLib.StandardFonts.HelveticaBold
            );

            const italicFont = await pdf.embedFont(
                PDFLib.StandardFonts.HelveticaOblique
            );

            const boldItalicFont = await pdf.embedFont(
                PDFLib.StandardFonts.HelveticaBoldOblique
            );

            for (const annotation of annotations) {
                const pageIndex = annotation.pageNumber - 1;

                if (
                    pageIndex < 0 ||
                    pageIndex >= pdf.getPageCount()
                ) {
                    continue;
                }

                const page = pdf.getPage(pageIndex);

                if (annotation.type === "highlight") {
                    this.drawHighlight(page, annotation);
                    continue;
                }

                if (annotation.type === "textMarkup") {
                    this.drawTextMarkup(page, annotation);
                    continue;
                }

                if (annotation.type === "drawing") {
                    if (annotation.shapeType) {
                        this.drawShape(page, annotation);
                    } else {
                        this.drawFreehand(page, annotation);
                    }

                    continue;
                }

                if (annotation.type !== "text") {
                    continue;
                }

                const fontSize =
                    Number(annotation.fontSize) || 12;

                const rotation =
                    Number(annotation.rotation) || 0;

                const pdfRotation = -rotation;

                let font = regularFont;

                if (annotation.bold && annotation.italic) {
                    font = boldItalicFont;
                } else if (annotation.bold) {
                    font = boldFont;
                } else if (annotation.italic) {
                    font = italicFont;
                }

                const text = String(annotation.text || "");

                if (!text.trim()) {
                    continue;
                }

                const textColor = this.getPdfColor(
                    annotation.color,
                    "#000000"
                );

                const backgroundColor =
                    annotation.backgroundColor;

                const hasBackground =
                    typeof backgroundColor === "string" &&
                    /^#[0-9a-f]{6}$/i.test(backgroundColor);

                const fillColor = hasBackground
                    ? this.getPdfColor(backgroundColor, "#FFFFFF")
                    : null;

                const maxWidth =
                    Number.isFinite(Number(annotation.width)) &&
                    annotation.width !== null &&
                    Number(annotation.width) > 0
                        ? Number(annotation.width)
                        : null;

                const lines = this.wrapText(
                    text,
                    font,
                    fontSize,
                    maxWidth
                );

                const lineHeight = fontSize * 1.2;

                let measuredWidth = 0;

                lines.forEach(line => {
                    const lineWidth = font.widthOfTextAtSize(
                        line,
                        fontSize
                    );

                    measuredWidth = Math.max(
                        measuredWidth,
                        lineWidth
                    );
                });

                const boxWidth = maxWidth || measuredWidth;

                const boxHeight =
                    Number.isFinite(Number(annotation.height)) &&
                    annotation.height !== null &&
                    Number(annotation.height) > 0
                        ? Number(annotation.height)
                        : lines.length * lineHeight;

                const boxBottom =
                    annotation.y + fontSize - boxHeight;

                const boxCenterX =
                    annotation.x + boxWidth / 2;

                const boxCenterY =
                    boxBottom + boxHeight / 2;

                page.pushOperators(
                    PDFLib.pushGraphicsState(),
                    PDFLib.translate(boxCenterX, boxCenterY),
                    PDFLib.rotateDegrees(pdfRotation),
                    PDFLib.translate(-boxCenterX, -boxCenterY)
                );

                if (hasBackground) {
                    page.drawRectangle({
                        x: annotation.x,
                        y: boxBottom,
                        width: boxWidth,
                        height: boxHeight,
                        color: fillColor
                    });
                }

                lines.forEach((line, index) => {
                    const lineY =
                        annotation.y - index * lineHeight;

                    const lineWidth = font.widthOfTextAtSize(
                        line,
                        fontSize
                    );

                    page.drawText(line, {
                        x: annotation.x,
                        y: lineY,
                        size: fontSize,
                        font,
                        color: textColor
                    });

                    const decorationLines = [];

                    if (annotation.underline) {
                        decorationLines.push({
                            offset: fontSize * 0.12,
                            position: "below"
                        });
                    }

                    if (annotation.strikethrough) {
                        decorationLines.push({
                            offset: fontSize * 0.30,
                            position: "above"
                        });
                    }

                    if (annotation.doubleStrikethrough) {
                        decorationLines.push({
                            offset: fontSize * 0.30,
                            position: "above"
                        });

                        decorationLines.push({
                            offset: fontSize * 0.43,
                            position: "above"
                        });
                    }

                    decorationLines.forEach(decoration => {
                        const decorationY =
                            decoration.position === "above"
                                ? lineY + decoration.offset
                                : lineY - decoration.offset;

                        page.drawLine({
                            start: {
                                x: annotation.x,
                                y: decorationY
                            },
                            end: {
                                x: annotation.x + lineWidth,
                                y: decorationY
                            },
                            thickness: 1,
                            color: textColor
                        });
                    });
                });

                page.pushOperators(
                    PDFLib.popGraphicsState()
                );
            }

            const outputBytes = await pdf.save();

            const name = PdfUtils.getSafeFilename(
                this.document.fileName
            );

            PdfUtils.createDownload(
                outputBytes,
                name + "-edited.pdf"
            );

            this.app.ui.setStatus("Download started");

        } finally {
            this.app.ui.hideLoading();
        }
    }

}