import type {SvgRendererImageFormat} from './render-still-as-svg';
import {withResolvers} from './with-resolvers';

/**
 * Convert an SVG string to a raster image (PNG, JPEG, or WebP)
 * using OffscreenCanvas in the browser.
 */
export const rasterizeSvg = ({
	svgString,
	width,
	height,
	imageFormat,
	scale,
}: {
	svgString: string;
	width: number;
	height: number;
	imageFormat: SvgRendererImageFormat;
	scale: number;
}): Promise<Blob> => {
	const scaledWidth = Math.ceil(width * scale);
	const scaledHeight = Math.ceil(height * scale);

	const canvas = new OffscreenCanvas(scaledWidth, scaledHeight);
	const ctx = canvas.getContext('2d');
	if (!ctx) {
		throw new Error('Could not get 2d context from OffscreenCanvas');
	}

	const {promise, resolve, reject} = withResolvers<Blob>();

	const image = new Image();

	// Encode SVG as data URL
	const blob = new Blob([svgString], {type: 'image/svg+xml;charset=utf-8'});
	const url = URL.createObjectURL(blob);

	image.onload = async () => {
		try {
			ctx.drawImage(image, 0, 0, scaledWidth, scaledHeight);
			URL.revokeObjectURL(url);

			const resultBlob = await canvas.convertToBlob({
				type: `image/${imageFormat}`,
			});
			resolve(resultBlob);
		} catch (err) {
			URL.revokeObjectURL(url);
			reject(err);
		}
	};

	image.onerror = () => {
		URL.revokeObjectURL(url);
		reject(new Error('Failed to load SVG as image for rasterization'));
	};

	image.src = url;

	return promise;
};
