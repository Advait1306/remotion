export const parseBorderRadius = (
	borderRadius: string,
	width: number,
	height: number,
): {rx: number; ry: number} => {
	if (!borderRadius || borderRadius === '0px') {
		return {rx: 0, ry: 0};
	}

	const parts = borderRadius.split(' ').map((part) => {
		if (part.endsWith('px')) {
			return parseFloat(part);
		}

		if (part.endsWith('%')) {
			// For percentage, use the reference dimension
			return (parseFloat(part) / 100) * Math.min(width, height);
		}

		return parseFloat(part) || 0;
	});

	// Simplified: use the first value for both rx and ry
	const rx = Math.min(parts[0] ?? 0, width / 2);
	const ry = Math.min(parts[0] ?? 0, height / 2);

	return {rx, ry};
};

export const parseBorder = (
	computedStyle: CSSStyleDeclaration,
): {
	color: string;
	width: number;
	style: string;
} | null => {
	const width = parseFloat(computedStyle.borderTopWidth);
	if (!width || width === 0) {
		return null;
	}

	return {
		color: computedStyle.borderTopColor,
		width,
		style: computedStyle.borderTopStyle,
	};
};

export const matrixToCssTransform = (matrix: DOMMatrix): string => {
	// SVG uses a 6-value matrix for 2D transforms: matrix(a, b, c, d, e, f)
	return `matrix(${matrix.a}, ${matrix.b}, ${matrix.c}, ${matrix.d}, ${matrix.e}, ${matrix.f})`;
};

export const isTransparent = (color: string): boolean => {
	if (!color) return true;
	if (color === 'transparent') return true;
	if (color === 'rgba(0, 0, 0, 0)') return true;
	// Match rgba with alpha 0
	const rgbaMatch = color.match(
		/rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*([\d.]+)\s*\)/,
	);
	if (rgbaMatch && parseFloat(rgbaMatch[1]) === 0) return true;
	return false;
};

export const hasVisibleBackground = (
	computedStyle: CSSStyleDeclaration,
): boolean => {
	const {backgroundColor, backgroundImage} = computedStyle;
	if (backgroundImage && backgroundImage !== 'none') {
		return true;
	}

	return !isTransparent(backgroundColor);
};

export const parseBoxShadow = (
	boxShadow: string,
): Array<{
	offsetX: number;
	offsetY: number;
	blurRadius: number;
	spreadRadius: number;
	color: string;
	inset: boolean;
}> => {
	if (!boxShadow || boxShadow === 'none') {
		return [];
	}

	const shadows: Array<{
		offsetX: number;
		offsetY: number;
		blurRadius: number;
		spreadRadius: number;
		color: string;
		inset: boolean;
	}> = [];

	// Very simplified parser - handles the most common cases
	const parts = boxShadow.split(/,(?![^(]*\))/);
	for (const part of parts) {
		const trimmed = part.trim();
		const inset = trimmed.startsWith('inset');
		const values = trimmed.replace('inset', '').trim();

		// Extract color and numeric values
		const colorMatch = values.match(/(rgb[a]?\([^)]+\)|#[0-9a-fA-F]+|\w+)\s*$/);
		const color = colorMatch?.[1] ?? 'rgba(0,0,0,0.5)';
		const numericPart = values.replace(
			/(rgb[a]?\([^)]+\)|#[0-9a-fA-F]+|\w+)\s*$/,
			'',
		);
		const nums = numericPart.match(/-?[\d.]+/g)?.map(Number) ?? [];

		shadows.push({
			offsetX: nums[0] ?? 0,
			offsetY: nums[1] ?? 0,
			blurRadius: nums[2] ?? 0,
			spreadRadius: nums[3] ?? 0,
			color,
			inset,
		});
	}

	return shadows;
};
