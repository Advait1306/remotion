const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK_NS = 'http://www.w3.org/1999/xlink';

let clipIdCounter = 0;

export const resetClipIdCounter = () => {
	clipIdCounter = 0;
};

export const generateClipId = (): string => {
	return `svg-renderer-clip-${clipIdCounter++}`;
};

export const createSvgElement = (tag: string): SVGElement => {
	return document.createElementNS(SVG_NS, tag);
};

export const createSvgRoot = ({
	width,
	height,
	scale,
}: {
	width: number;
	height: number;
	scale: number;
}): SVGSVGElement => {
	const svg = document.createElementNS(SVG_NS, 'svg') as SVGSVGElement;
	svg.setAttribute('xmlns', SVG_NS);
	svg.setAttribute('xmlns:xlink', XLINK_NS);
	svg.setAttribute('width', String(width * scale));
	svg.setAttribute('height', String(height * scale));
	svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
	return svg;
};

export const setAttributes = (
	el: SVGElement,
	attrs: Record<string, string | number | undefined>,
) => {
	for (const [key, value] of Object.entries(attrs)) {
		if (value !== undefined) {
			el.setAttribute(key, String(value));
		}
	}
};

export const setXlinkHref = (el: SVGElement, href: string) => {
	el.setAttribute('href', href);
};

export const createRect = ({
	x,
	y,
	width,
	height,
	fill,
	rx,
	ry,
	stroke,
	strokeWidth,
	opacity,
}: {
	x: number;
	y: number;
	width: number;
	height: number;
	fill?: string;
	rx?: number;
	ry?: number;
	stroke?: string;
	strokeWidth?: number;
	opacity?: number;
}): SVGElement => {
	const rect = createSvgElement('rect');
	setAttributes(rect, {
		x,
		y,
		width,
		height,
		fill: fill ?? 'none',
		rx,
		ry,
		stroke,
		'stroke-width': strokeWidth,
		opacity,
	});
	return rect;
};

export const createGroup = ({
	transform,
	opacity,
	clipPathId,
}: {
	transform?: string;
	opacity?: number;
	clipPathId?: string;
}): SVGElement => {
	const g = createSvgElement('g');
	if (transform) {
		g.setAttribute('transform', transform);
	}

	if (opacity !== undefined && opacity < 1) {
		g.setAttribute('opacity', String(opacity));
	}

	if (clipPathId) {
		g.setAttribute('clip-path', `url(#${clipPathId})`);
	}

	return g;
};

export const createClipPath = ({
	id,
	x,
	y,
	width,
	height,
	rx,
	ry,
}: {
	id: string;
	x: number;
	y: number;
	width: number;
	height: number;
	rx?: number;
	ry?: number;
}): SVGElement => {
	const clipPath = createSvgElement('clipPath');
	clipPath.setAttribute('id', id);
	const rect = createRect({x, y, width, height, rx, ry, fill: 'black'});
	clipPath.appendChild(rect);
	return clipPath;
};

export const createImage = ({
	href,
	x,
	y,
	width,
	height,
}: {
	href: string;
	x: number;
	y: number;
	width: number;
	height: number;
}): SVGElement => {
	const image = createSvgElement('image');
	setXlinkHref(image, href);
	setAttributes(image, {x, y, width, height});
	image.setAttribute('preserveAspectRatio', 'xMidYMid slice');
	return image;
};

export const createText = ({
	x,
	y,
	fill,
	fontSize,
	fontFamily,
	fontWeight,
	fontStyle,
	textDecoration,
	letterSpacing,
	textContent,
	dominantBaseline,
}: {
	x: number;
	y: number;
	fill: string;
	fontSize: string;
	fontFamily: string;
	fontWeight: string;
	fontStyle: string;
	textDecoration: string;
	letterSpacing: string;
	textContent: string;
	dominantBaseline?: string;
}): SVGElement => {
	const text = createSvgElement('text');
	setAttributes(text, {
		x,
		y,
		fill,
		'font-size': fontSize,
		'font-family': fontFamily,
		'font-weight': fontWeight,
		'font-style': fontStyle,
		'letter-spacing': letterSpacing,
		'dominant-baseline': dominantBaseline ?? 'auto',
	});
	if (textDecoration && textDecoration !== 'none') {
		text.setAttribute('text-decoration', textDecoration);
	}

	text.textContent = textContent;
	return text;
};
