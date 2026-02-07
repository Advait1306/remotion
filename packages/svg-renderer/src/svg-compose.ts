import {handleElement} from './drawing/handle-element';
import {handleSvgElement} from './drawing/handle-svg-element';
import {handleTextNode} from './drawing/handle-text-node';
import {createSvgElement} from './svg-builder';

/**
 * Recursively walk the DOM tree rooted at `element` and build a
 * corresponding SVG element tree.
 *
 * @returns The SVG group element containing the converted content.
 */
const convertNodeToSvg = ({
	node,
	parentRect,
	defs,
	rootElement,
}: {
	node: Node;
	parentRect: {x: number; y: number; width: number; height: number};
	defs: SVGElement;
	rootElement: HTMLElement;
}): SVGElement | null => {
	// Handle text nodes
	if (node instanceof Text) {
		return handleTextNode({node, parentRect});
	}

	if (!(node instanceof HTMLElement) && !(node instanceof SVGElement)) {
		return null;
	}

	const element = node;
	const computedStyle = getComputedStyle(element);

	// Skip hidden elements
	if (
		computedStyle.display === 'none' ||
		computedStyle.visibility === 'hidden'
	) {
		return null;
	}

	// Skip zero-opacity elements
	if (parseFloat(computedStyle.opacity) === 0) {
		return null;
	}

	// Handle inline SVG elements - copy them directly
	if (element instanceof SVGSVGElement) {
		const svgBounds = element.getBoundingClientRect();
		return handleSvgElement({
			svgElement: element,
			rect: {
				x: svgBounds.left - parentRect.x,
				y: svgBounds.top - parentRect.y,
				width: svgBounds.width,
				height: svgBounds.height,
			},
		});
	}

	// Skip child SVG elements (they're handled as part of their parent SVGSVGElement)
	if (element instanceof SVGElement && !(element instanceof SVGSVGElement)) {
		return null;
	}

	if (!(element instanceof HTMLElement)) {
		return null;
	}

	const dimensions = element.getBoundingClientRect();

	// Skip zero-size elements
	if (dimensions.width <= 0 || dimensions.height <= 0) {
		return null;
	}

	const rect = {
		x: dimensions.left - parentRect.x,
		y: dimensions.top - parentRect.y,
		width: dimensions.width,
		height: dimensions.height,
	};

	// Convert the element itself (background, border, etc.)
	const {group, contentGroup} = handleElement({
		element,
		computedStyle,
		rect,
		defs,
	});

	// Handle CSS transforms
	const {transform} = computedStyle;
	if (transform && transform !== 'none') {
		const matrix = new DOMMatrix(transform);
		// Get transform origin
		const originStr = computedStyle.transformOrigin;
		const originParts = originStr.split(' ').map(parseFloat);
		const ox = originParts[0] ?? rect.width / 2;
		const oy = originParts[1] ?? rect.height / 2;

		// Apply transform: translate to origin, apply matrix, translate back
		const svgTransform =
			`translate(${rect.x + ox}, ${rect.y + oy}) ` +
			`matrix(${matrix.a}, ${matrix.b}, ${matrix.c}, ${matrix.d}, ${matrix.e}, ${matrix.f}) ` +
			`translate(${-(rect.x + ox)}, ${-(rect.y + oy)})`;
		group.setAttribute('transform', svgTransform);
	}

	// Recursively process children
	for (const child of Array.from(element.childNodes)) {
		const svgChild = convertNodeToSvg({
			node: child,
			parentRect: {
				x: parentRect.x,
				y: parentRect.y,
				width: parentRect.width,
				height: parentRect.height,
			},
			defs,
			rootElement,
		});
		if (svgChild) {
			contentGroup.appendChild(svgChild);
		}
	}

	return group;
};

/**
 * Walk the DOM tree of a rendered Remotion composition and produce
 * an SVG element tree that visually reproduces it.
 */
export const composeSvg = ({
	element,
	width,
	height,
	defs,
}: {
	element: HTMLElement;
	width: number;
	height: number;
	defs: SVGElement;
}): SVGElement => {
	const rootGroup = createSvgElement('g');

	const parentRect = element.getBoundingClientRect();
	const containerRect = {
		x: parentRect.x,
		y: parentRect.y,
		width,
		height,
	};

	for (const child of Array.from(element.childNodes)) {
		const svgChild = convertNodeToSvg({
			node: child,
			parentRect: containerRect,
			defs,
			rootElement: element,
		});
		if (svgChild) {
			rootGroup.appendChild(svgChild);
		}
	}

	return rootGroup;
};
