
export class PdfEditTextModel {

    constructor(app) {
        this.app = app;
        this.pages = new Map();
        this.pdfDocument = null;
    }

    buildPage(pageData, viewport) {
        if (!pageData || !Array.isArray(pageData.items)) {
            throw new Error("Invalid extracted page data.");
        }

        const pdfDocument = this.app.document.pdfDocument;

        if (!pdfDocument) {
            throw new Error("Open a PDF before editing text.");
        }

        if (this.pdfDocument !== pdfDocument) {
            this.clear();
            this.pdfDocument = pdfDocument;
        }

        const previousPage = this.pages.get(pageData.pageNumber);

        const lines = this.groupItemsIntoLines(
            pageData.items,
            viewport
        );

        const paragraphs = this.groupLinesIntoParagraphs(lines);
        const targets = [];

        for (let index = 0; index < paragraphs.length; index++) {
            const target = this.createTarget(
                pageData.pageNumber,
                index,
                paragraphs[index],
                viewport
            );

            if (!target) {
                continue;
            }

            const previousTarget = previousPage?.targets.find(
                item => item.id === target.id
            );

            if (previousTarget) {
                target.formatChanged = previousTarget.formatChanged;
                target.currentText = previousTarget.currentText;
                target.modified = previousTarget.modified;
                target.deleted = previousTarget.deleted;

                if (previousTarget.format) {
                    target.format = {
                        ...previousTarget.format
                    };
                }
            }

            targets.push(target);
        }

        const pageModel = {
            pageNumber: pageData.pageNumber,
            targets
        };

        this.pages.set(pageData.pageNumber, pageModel);

        return pageModel;
    }

    groupItemsIntoLines(items, viewport) {
        const positionedItems = [];

        for (const item of items) {
            if (
                !item ||
                typeof item.text !== "string" ||
                !item.text.trim() ||
                !Array.isArray(item.pdfQuad) ||
                item.pdfQuad.length !== 4
            ) {
                continue;
            }

            const quad = this.convertQuadToViewport(
                item.pdfQuad,
                viewport
            );

            if (!quad) {
                continue;
            }

            const bounds = this.getBounds(quad);

            if (bounds.width <= 0 || bounds.height <= 0) {
                continue;
            }

            positionedItems.push({
                original: item,
                text: item.text,
                quad,
                bounds,
                fontSize: Math.max(
                    1,
                    Number(item.fontSize) || bounds.height
                )
            });
        }

        positionedItems.sort((a, b) => {
            const difference = a.bounds.top - b.bounds.top;

            if (Math.abs(difference) > 2) {
                return difference;
            }

            return a.bounds.left - b.bounds.left;
        });

        const lines = [];

        for (const item of positionedItems) {
            let matchingLine = null;

            for (let index = lines.length - 1; index >= 0; index--) {
                const line = lines[index];

                if (
                    item.bounds.top - line.bounds.bottom >
                    Math.max(item.fontSize * 1.5, 12)
                ) {
                    break;
                }

                const centerDifference = Math.abs(
                    item.bounds.centerY - line.bounds.centerY
                );

                const tolerance = Math.max(
                    item.fontSize,
                    line.fontSize
                ) * 0.55;

                if (centerDifference <= tolerance) {
                    matchingLine = line;
                    break;
                }
            }

            if (!matchingLine) {
                matchingLine = {
                    items: [],
                    bounds: { ...item.bounds },
                    fontSize: item.fontSize,
                    centerY: item.bounds.centerY
                };

                lines.push(matchingLine);
            }

            matchingLine.items.push(item);

            matchingLine.bounds = this.mergeBounds(
                matchingLine.bounds,
                item.bounds
            );

            matchingLine.fontSize = Math.max(
                matchingLine.fontSize,
                item.fontSize
            );

            matchingLine.centerY =
                matchingLine.items.reduce(
                    (total, entry) => total + entry.bounds.centerY,
                    0
                ) / matchingLine.items.length;
        }

        for (const line of lines) {
            line.items.sort(
                (a, b) => a.bounds.left - b.bounds.left
            );

            line.text = this.joinLineItems(line.items);
        }

        lines.sort(
            (a, b) => a.bounds.top - b.bounds.top
        );

        return lines;
    }

    joinLineItems(items) {
        let text = "";
        let previous = null;

        for (const entry of items) {
            if (!text) {
                text = entry.text;
                previous = entry;
                continue;
            }

            const alreadySeparated =
                /\s$/.test(text) ||
                /^\s/.test(entry.text);

            const gap =
                entry.bounds.left - previous.bounds.right;

            const spaceWidth = Math.max(
                1,
                Math.min(
                    previous.fontSize,
                    entry.fontSize
                ) * 0.22
            );

            if (!alreadySeparated && gap > spaceWidth) {
                text += " ";
            }

            text += entry.text;
            previous = entry;
        }

        return text;
    }

    groupLinesIntoParagraphs(lines) {
        const paragraphs = [];

        for (const line of lines) {
            const previous =
                paragraphs[paragraphs.length - 1];

            if (!previous) {
                paragraphs.push(this.createParagraph(line));
                continue;
            }

            const previousLine =
                previous.lines[previous.lines.length - 1];

            const verticalGap =
                line.bounds.top - previousLine.bounds.bottom;

            const expectedLineHeight = Math.max(
                previousLine.bounds.height,
                line.bounds.height,
                previous.fontSize
            );

            const startDifference = Math.abs(
                line.bounds.left - previousLine.bounds.left
            );

            const isLargeGap =
                verticalGap > expectedLineHeight * 0.85;

            const isNewIndent =
                startDifference > previous.fontSize * 2.5 &&
                verticalGap > expectedLineHeight * 0.25;

            if (isLargeGap || isNewIndent) {
                paragraphs.push(this.createParagraph(line));
                continue;
            }

            previous.lines.push(line);

            previous.bounds = this.mergeBounds(
                previous.bounds,
                line.bounds
            );

            previous.fontSize = Math.max(
                previous.fontSize,
                line.fontSize
            );
        }

        return paragraphs;
    }

    createParagraph(line) {
        return {
            lines: [line],
            bounds: { ...line.bounds },
            fontSize: line.fontSize
        };
    }

    createTarget(pageNumber, index, paragraph, viewport) {
        const items = paragraph.lines.flatMap(
            line => line.items
        );

        if (!items.length) {
            return null;
        }

        const text = paragraph.lines
            .map(line => line.text)
            .join("\n");

        if (!text.trim()) {
            return null;
        }

        const firstItem = items[0].original;

        return {
            formatChanged: false,
            id: `page-${pageNumber}-paragraph-${index}`,

            pageNumber,
            index,

            original: {
                text,

                items: items.map(entry => entry.original),

                lines: paragraph.lines,

                bounds: { ...paragraph.bounds }
            },

            currentText: text,

            modified: false,
            deleted: false,

            items: items.map(entry => entry.original),

            viewportBounds: {
                ...paragraph.bounds
            },

            // Font size in PDF points, not screen pixels.
            fontSize: paragraph.fontSize,

            // Current PDF viewport scale.
            viewportScale: Number(viewport.scale) || 1,

            fontFamily:
                firstItem.fontFamily || "Arial",

            fontWeight:
                firstItem.fontWeight || "normal",

            fontStyle:
                firstItem.fontStyle || "normal",

            selected: false,

            format: {
                fontFamily: firstItem.fontFamily || "Arial",
                fontSize: paragraph.fontSize,
                bold: firstItem.fontWeight === "bold",
                italic: firstItem.fontStyle === "italic",
                underline: false,
                strikethrough: false,
                doubleStrikethrough: false,
                textAlign: "left"
            }
        };
    }

    convertQuadToViewport(pdfQuad, viewport) {
        if (
            !viewport ||
            typeof viewport.convertToViewportPoint !== "function"
        ) {
            return null;
        }

        return pdfQuad.map(point => {
            const converted =
                viewport.convertToViewportPoint(
                    point.x,
                    point.y
                );

            return {
                x: converted[0],
                y: converted[1]
            };
        });
    }

    getBounds(points) {
        const xValues = points.map(point => point.x);
        const yValues = points.map(point => point.y);

        const left = Math.min(...xValues);
        const top = Math.min(...yValues);
        const right = Math.max(...xValues);
        const bottom = Math.max(...yValues);

        return {
            x: left,
            y: top,
            left,
            top,
            right,
            bottom,
            width: right - left,
            height: bottom - top,
            centerY: (top + bottom) / 2
        };
    }

    mergeBounds(first, second) {
        const left = Math.min(first.left, second.left);
        const top = Math.min(first.top, second.top);
        const right = Math.max(first.right, second.right);
        const bottom = Math.max(first.bottom, second.bottom);

        return {
            x: left,
            y: top,
            left,
            top,
            right,
            bottom,
            width: right - left,
            height: bottom - top,
            centerY: (top + bottom) / 2
        };
    }

    updateText(targetId, text) {
    const target = this.getTarget(targetId);
    
    if (!target || typeof text !== "string") {
        return false;
    }
    
    target.currentText = text;
    target.deleted = !text.trim();
    
    target.modified =
        text !== target.original.text ||
        target.formatChanged;
    
    return true;
}

    deleteTarget(targetId) {
        const target = this.getTarget(targetId);

        if (!target) {
            return false;
        }

        target.currentText = "";
        target.deleted = true;
        target.modified = true;

        return true;
    }

    restoreTarget(targetId) {
        const target = this.getTarget(targetId);
        if (!target) {
            return false;
        }
        target.formatChanged = false;

        target.currentText = target.original.text;
        target.modified = false;
        target.deleted = false;

        return true;
    }

    getTarget(targetId) {
        for (const page of this.pages.values()) {
            const target = page.targets.find(
                item => item.id === targetId
            );

            if (target) {
                return target;
            }
        }

        return null;
    }

    getPage(pageNumber) {
        return this.pages.get(pageNumber) || null;
    }

    getAllTargets() {
        const targets = [];

        for (const page of this.pages.values()) {
            targets.push(...page.targets);
        }

        return targets;
    }

    clear() {
        this.pages.clear();
        this.pdfDocument = null;
    }

    destroy() {
        this.clear();
    }
}
