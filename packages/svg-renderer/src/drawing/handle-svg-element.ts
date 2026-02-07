import {createGroup, createSvgElement, setAttributes} from '../svg-builder';

/**
 * Handle an inline SVG element by cloning it into the output SVG.
 * The SVG is positioned according to its bounding rect relative
 * to the parent.
 */
export const handleSvgElement = ({
	svgElement,
	rect,
}: {
	svgElement: SVGSVGElement;
	rect: {x: number; y: number; width: number; height: number};
}): SVGElement => {
	const group = createGroup({});

	// Create a nested <svg> element to position and contain the inline SVG
	const nestedSvg = createSvgElement('svg') as SVGSVGElement;
	setAttributes(nestedSvg, {
		x: rect.x,
		y: rect.y,
		width: rect.width,
		height: rect.height,
	});

	// Copy the viewBox if it exists
	const viewBox = svgElement.getAttribute('viewBox');
	if (viewBox) {
		nestedSvg.setAttribute('viewBox', viewBox);
	} else {
		// Default viewBox from the SVG's width/height attributes
		const svgWidth = svgElement.getAttribute('width') ?? String(rect.width);
		const svgHeight = svgElement.getAttribute('height') ?? String(rect.height);
		nestedSvg.setAttribute(
			'viewBox',
			`0 0 ${parseFloat(svgWidth)} ${parseFloat(svgHeight)}`,
		);
	}

	nestedSvg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

	// Clone all children of the original SVG into the nested SVG
	for (const child of Array.from(svgElement.childNodes)) {
		nestedSvg.appendChild(child.cloneNode(true));
	}

	// Copy relevant attributes (fill, stroke, etc.)
	const computedStyle = getComputedStyle(svgElement);
	if (computedStyle.fill && computedStyle.fill !== 'rgb(0, 0, 0)') {
		nestedSvg.setAttribute('fill', computedStyle.fill);
	}

	if (computedStyle.color) {
		nestedSvg.setAttribute('color', computedStyle.color);
	}

	group.appendChild(nestedSvg);
	return group;
};
