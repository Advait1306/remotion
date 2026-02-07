/**
 * Serialize an SVG element to an XML string with proper declaration.
 */
export const serializeSvg = (svg: SVGSVGElement): string => {
	const serializer = new XMLSerializer();
	const svgString = serializer.serializeToString(svg);

	return `<?xml version="1.0" encoding="UTF-8"?>\n${svgString}`;
};
