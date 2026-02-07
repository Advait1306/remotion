import {
	createClipPath,
	createGroup,
	createImage,
	createRect,
	createSvgElement,
	generateClipId,
	setAttributes,
} from '../svg-builder';
import {
	hasVisibleBackground,
	parseBorder,
	parseBorderRadius,
	parseBoxShadow,
} from './css-to-svg';

const createBoxShadowFilter = (
	shadows: ReturnType<typeof parseBoxShadow>,
	filterId: string,
): SVGElement | null => {
	if (shadows.length === 0) return null;

	const filter = createSvgElement('filter');
	filter.setAttribute('id', filterId);
	// Extend filter region to catch shadows
	setAttributes(filter, {
		x: '-50%',
		y: '-50%',
		width: '200%',
		height: '200%',
	});

	for (const shadow of shadows) {
		if (shadow.inset) continue;

		const feDropShadow = createSvgElement('feDropShadow');
		setAttributes(feDropShadow, {
			dx: shadow.offsetX,
			dy: shadow.offsetY,
			stdDeviation: shadow.blurRadius / 2,
			'flood-color': shadow.color,
		});
		filter.appendChild(feDropShadow);
	}

	return filter;
};

const getBackgroundGradientDefs = (
	backgroundImage: string,
	_rect: {x: number; y: number; width: number; height: number},
): {element: SVGElement; id: string} | null => {
	if (!backgroundImage || backgroundImage === 'none') return null;

	const linearMatch = backgroundImage.match(/linear-gradient\((.+)\)/);
	if (linearMatch) {
		const gradientId = generateClipId();
		const gradient = createSvgElement('linearGradient');
		gradient.setAttribute('id', gradientId);

		// Parse direction
		const content = linearMatch[1];
		const dirMatch = content.match(/^(\d+)deg/);
		if (dirMatch) {
			const angle = parseFloat(dirMatch[1]);
			const rad = ((angle - 90) * Math.PI) / 180;
			setAttributes(gradient, {
				x1: String(50 - 50 * Math.cos(rad)) + '%',
				y1: String(50 - 50 * Math.sin(rad)) + '%',
				x2: String(50 + 50 * Math.cos(rad)) + '%',
				y2: String(50 + 50 * Math.sin(rad)) + '%',
			});
		}

		// Parse color stops
		const colorStopRegex = /(rgba?\([^)]+\)|#[0-9a-fA-F]+|\w+)\s*([\d.]+%)?/g;
		let match;
		const stops: Array<{color: string; offset?: string}> = [];
		while ((match = colorStopRegex.exec(content)) !== null) {
			stops.push({
				color: match[1],
				offset: match[2],
			});
		}

		for (let i = 0; i < stops.length; i++) {
			const stop = createSvgElement('stop');
			const offset =
				stops[i].offset ?? `${(i / Math.max(stops.length - 1, 1)) * 100}%`;
			setAttributes(stop, {
				offset,
				'stop-color': stops[i].color,
			});
			gradient.appendChild(stop);
		}

		return {element: gradient, id: gradientId};
	}

	return null;
};

export const handleElement = ({
	element,
	computedStyle,
	rect,
	defs,
}: {
	element: HTMLElement | SVGElement;
	computedStyle: CSSStyleDeclaration;
	rect: {x: number; y: number; width: number; height: number};
	defs: SVGElement;
}): {group: SVGElement; contentGroup: SVGElement} => {
	const {backgroundColor, backgroundImage, overflow, opacity} = computedStyle;

	const borderRadius = parseBorderRadius(
		computedStyle.borderRadius,
		rect.width,
		rect.height,
	);
	const border = parseBorder(computedStyle);
	const boxShadows = parseBoxShadow(computedStyle.boxShadow);

	const elementOpacity = parseFloat(opacity);
	const group = createGroup({
		opacity: elementOpacity,
	});

	// Handle box shadow filter
	if (boxShadows.length > 0) {
		const filterId = generateClipId();
		const filterEl = createBoxShadowFilter(boxShadows, filterId);
		if (filterEl) {
			defs.appendChild(filterEl);
			// Apply filter to a wrapper rect
			const shadowRect = createRect({
				x: rect.x,
				y: rect.y,
				width: rect.width,
				height: rect.height,
				fill: backgroundColor,
				rx: borderRadius.rx,
				ry: borderRadius.ry,
			});
			shadowRect.setAttribute('filter', `url(#${filterId})`);
			group.appendChild(shadowRect);
		}
	}

	// Handle background
	if (hasVisibleBackground(computedStyle)) {
		const gradientDef = getBackgroundGradientDefs(backgroundImage, rect);
		let fill: string;
		if (gradientDef) {
			defs.appendChild(gradientDef.element);
			fill = `url(#${gradientDef.id})`;
		} else {
			fill = backgroundColor;
		}

		const bgRect = createRect({
			x: rect.x,
			y: rect.y,
			width: rect.width,
			height: rect.height,
			fill,
			rx: borderRadius.rx,
			ry: borderRadius.ry,
		});
		group.appendChild(bgRect);
	}

	// Handle border
	if (border && border.style !== 'none') {
		const borderRect = createRect({
			x: rect.x + border.width / 2,
			y: rect.y + border.width / 2,
			width: Math.max(0, rect.width - border.width),
			height: Math.max(0, rect.height - border.width),
			fill: 'none',
			stroke: border.color,
			strokeWidth: border.width,
			rx: Math.max(0, borderRadius.rx - border.width / 2),
			ry: Math.max(0, borderRadius.ry - border.width / 2),
		});
		group.appendChild(borderRect);
	}

	// Handle overflow: hidden with clipPath
	let contentGroup: SVGElement;
	if (overflow === 'hidden') {
		const clipId = generateClipId();
		const clipPath = createClipPath({
			id: clipId,
			x: rect.x,
			y: rect.y,
			width: rect.width,
			height: rect.height,
			rx: borderRadius.rx,
			ry: borderRadius.ry,
		});
		defs.appendChild(clipPath);
		contentGroup = createGroup({clipPathId: clipId});
		group.appendChild(contentGroup);
	} else {
		contentGroup = group;
	}

	// Handle <img> elements
	if (element instanceof HTMLImageElement) {
		const {src} = element;
		if (src) {
			const imgEl = createImage({
				href: src,
				x: rect.x,
				y: rect.y,
				width: rect.width,
				height: rect.height,
			});

			// Apply object-fit if specified
			const {objectFit} = computedStyle;
			if (objectFit === 'contain') {
				imgEl.setAttribute('preserveAspectRatio', 'xMidYMid meet');
			} else if (objectFit === 'cover') {
				imgEl.setAttribute('preserveAspectRatio', 'xMidYMid slice');
			} else if (objectFit === 'fill') {
				imgEl.setAttribute('preserveAspectRatio', 'none');
			} else if (objectFit === 'none') {
				imgEl.setAttribute('preserveAspectRatio', 'xMidYMid meet');
			}

			contentGroup.appendChild(imgEl);
		}
	}

	// Handle <canvas> elements
	if (element instanceof HTMLCanvasElement) {
		try {
			const dataUrl = element.toDataURL('image/png');
			const imgEl = createImage({
				href: dataUrl,
				x: rect.x,
				y: rect.y,
				width: rect.width,
				height: rect.height,
			});
			contentGroup.appendChild(imgEl);
		} catch {
			// Canvas may be tainted
		}
	}

	return {group, contentGroup};
};
