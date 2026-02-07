import {createText} from '../svg-builder';

const getTextForRect = (
	node: Text,
	_range: Range,
	rectIndex: number,
	rects: DOMRectList,
): string => {
	const text = node.textContent ?? '';

	// If there's only one rect, return the full text
	if (rects.length === 1) {
		return text;
	}

	// For multi-line text, try to split by lines
	// This is an approximation - we split the text into roughly equal parts
	const lines = text.split('\n');
	if (lines.length >= rects.length) {
		return lines[rectIndex] ?? '';
	}

	// Fallback: divide text evenly across rects
	const charsPerRect = Math.ceil(text.length / rects.length);
	const start = rectIndex * charsPerRect;
	const end = Math.min(start + charsPerRect, text.length);
	return text.slice(start, end);
};

export const handleTextNode = ({
	node,
	parentRect,
}: {
	node: Text;
	parentRect: {x: number; y: number};
}): SVGElement | null => {
	const text = node.textContent;
	if (!text || !text.trim()) {
		return null;
	}

	const {parentElement} = node;
	if (!parentElement) {
		return null;
	}

	const computedStyle = getComputedStyle(parentElement);
	if (
		computedStyle.display === 'none' ||
		computedStyle.visibility === 'hidden'
	) {
		return null;
	}

	const range = document.createRange();
	range.selectNodeContents(node);
	const rects = range.getClientRects();

	if (rects.length === 0) {
		return null;
	}

	const {
		color,
		fontSize,
		fontFamily,
		fontWeight,
		fontStyle,
		letterSpacing,
		textDecorationLine,
		lineHeight,
	} = computedStyle;

	const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');

	for (let i = 0; i < rects.length; i++) {
		const rect = rects[i];

		// Calculate y position at baseline
		// The DOMRect top is the top of the text box.
		// We need the baseline, which is approximately top + ascent.
		// A rough approximation: baseline ~ top + fontSize * 0.8
		const fontSizePx = parseFloat(fontSize);
		const baselineY = rect.top - parentRect.y + fontSizePx * 0.85;

		// For each client rect, there might be a different substring
		// For simplicity, handle the full text content for the first rect,
		// or split by line for multi-line text
		const textEl = createText({
			x: rect.left - parentRect.x,
			y: baselineY,
			fill: color,
			fontSize,
			fontFamily,
			fontWeight,
			fontStyle,
			textDecoration: textDecorationLine,
			letterSpacing: letterSpacing === 'normal' ? '0' : letterSpacing,
			textContent: getTextForRect(node, range, i, rects),
		});

		// Handle line-height for vertical centering if needed
		if (lineHeight && lineHeight !== 'normal') {
			const lh = parseFloat(lineHeight);
			if (!Number.isNaN(lh) && lh > fontSizePx) {
				const extraSpace = lh - fontSizePx;
				textEl.setAttribute(
					'y',
					String(rect.top - parentRect.y + extraSpace / 2 + fontSizePx * 0.85),
				);
			}
		}

		group.appendChild(textEl);
	}

	return group;
};
