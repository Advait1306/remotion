import {
	Internals,
	type CalculateMetadataFunction,
	type LogLevel,
} from 'remotion';
import type {AnyZodObject} from 'zod';
import {checkForError, createScaffold} from './create-scaffold';
import type {
	CompositionCalculateMetadataOrExplicit,
	InferProps,
} from './props-if-has-props';
import {rasterizeSvg} from './rasterize';
import {onlyOneRenderAtATimeQueue} from './render-operations-queue';
import {serializeSvg} from './serialize';
import {
	createSvgElement,
	createSvgRoot,
	resetClipIdCounter,
} from './svg-builder';
import {composeSvg} from './svg-compose';
import {validateScale} from './validate-scale';
import {waitForReady} from './wait-for-ready';

export type SvgRendererImageFormat = 'png' | 'jpeg' | 'webp';

type InputPropsIfHasProps<
	Schema extends AnyZodObject,
	Props extends Record<string, unknown>,
> = AnyZodObject extends Schema
	? {} extends Props
		? {inputProps?: Record<string, unknown>}
		: {inputProps: Props}
	: {inputProps?: InferProps<Schema, Props>};

type MandatoryRenderStillAsSvgOptions<
	Schema extends AnyZodObject,
	Props extends Record<string, unknown>,
> = {
	frame: number;
} & {
	composition: CompositionCalculateMetadataOrExplicit<Schema, Props>;
};

type OptionalRenderStillAsSvgOptions<Schema extends AnyZodObject> = {
	delayRenderTimeoutInMilliseconds: number;
	logLevel: LogLevel;
	schema: Schema | undefined;
	signal: AbortSignal | null;
	scale: number;
	imageFormat: SvgRendererImageFormat | null;
};

type InternalRenderStillAsSvgOptions<
	Schema extends AnyZodObject,
	Props extends Record<string, unknown>,
> = MandatoryRenderStillAsSvgOptions<Schema, Props> &
	OptionalRenderStillAsSvgOptions<Schema> &
	InputPropsIfHasProps<Schema, Props>;

export type RenderStillAsSvgOptions<
	Schema extends AnyZodObject,
	Props extends Record<string, unknown>,
> = MandatoryRenderStillAsSvgOptions<Schema, Props> &
	Partial<OptionalRenderStillAsSvgOptions<Schema>> &
	InputPropsIfHasProps<Schema, Props>;

export type RenderStillAsSvgResult = {
	svg: string;
	blob: Blob | null;
};

async function internalRenderStillAsSvg<
	Schema extends AnyZodObject,
	Props extends Record<string, unknown>,
>({
	frame,
	delayRenderTimeoutInMilliseconds,
	logLevel,
	inputProps,
	schema,
	signal,
	scale,
	imageFormat,
	composition,
}: InternalRenderStillAsSvgOptions<
	Schema,
	Props
>): Promise<RenderStillAsSvgResult> {
	validateScale(scale);
	resetClipIdCounter();

	const resolved = await Internals.resolveVideoConfig({
		calculateMetadata:
			(composition.calculateMetadata as CalculateMetadataFunction<
				InferProps<AnyZodObject, Record<string, unknown>>
			>) ?? null,
		signal: signal ?? new AbortController().signal,
		defaultProps: composition.defaultProps ?? {},
		inputProps: inputProps ?? {},
		compositionId: composition.id,
		compositionDurationInFrames: composition.durationInFrames ?? null,
		compositionFps: composition.fps ?? null,
		compositionHeight: composition.height ?? null,
		compositionWidth: composition.width ?? null,
	});

	if (signal?.aborted) {
		throw new Error('renderStillAsSvg() was cancelled');
	}

	using scaffold = createScaffold({
		width: resolved.width,
		height: resolved.height,
		delayRenderTimeoutInMilliseconds,
		logLevel,
		resolvedProps: resolved.props,
		id: resolved.id,
		durationInFrames: resolved.durationInFrames,
		fps: resolved.fps,
		initialFrame: frame,
		schema: schema ?? null,
		Component: composition.component,
		defaultCodec: resolved.defaultCodec,
		defaultOutName: resolved.defaultOutName,
	});

	const {delayRenderScope, div, errorHolder} = scaffold;

	await waitForReady({
		timeoutInMilliseconds: delayRenderTimeoutInMilliseconds,
		scope: delayRenderScope,
		signal,
		apiName: 'renderStillAsSvg',
	});
	checkForError(errorHolder);

	if (signal?.aborted) {
		throw new Error('renderStillAsSvg() was cancelled');
	}

	Internals.Log.info(
		{logLevel, tag: '@remotion/svg-renderer'},
		`Composing SVG for frame ${frame} (${resolved.width}x${resolved.height}, scale=${scale})`,
	);

	// Build the SVG
	const svgRoot = createSvgRoot({
		width: resolved.width,
		height: resolved.height,
		scale,
	});

	const defs = createSvgElement('defs');
	svgRoot.appendChild(defs);

	const content = composeSvg({
		element: div,
		width: resolved.width,
		height: resolved.height,
		defs,
	});
	svgRoot.appendChild(content);

	// Remove empty defs
	if (defs.childNodes.length === 0) {
		svgRoot.removeChild(defs);
	}

	const svgString = serializeSvg(svgRoot);

	Internals.Log.info(
		{logLevel, tag: '@remotion/svg-renderer'},
		`SVG generated: ${svgString.length} bytes`,
	);

	// Optionally rasterize
	let blob: Blob | null = null;
	if (imageFormat) {
		Internals.Log.info(
			{logLevel, tag: '@remotion/svg-renderer'},
			`Rasterizing SVG to ${imageFormat}...`,
		);
		blob = await rasterizeSvg({
			svgString,
			width: resolved.width,
			height: resolved.height,
			imageFormat,
			scale,
		});
		Internals.Log.info(
			{logLevel, tag: '@remotion/svg-renderer'},
			`Rasterization complete: ${blob.size} bytes`,
		);
	}

	return {svg: svgString, blob};
}

/**
 * Render a single frame of a Remotion composition as an SVG string.
 *
 * Optionally, pass `imageFormat` to also get a rasterized Blob
 * (PNG, JPEG, or WebP) of the SVG.
 *
 * @example
 * ```tsx
 * import {renderStillAsSvg} from '@remotion/svg-renderer';
 *
 * const {svg, blob} = await renderStillAsSvg({
 *   composition: {
 *     id: 'MyComp',
 *     component: MyComp,
 *     width: 1920,
 *     height: 1080,
 *     fps: 30,
 *     durationInFrames: 90,
 *   },
 *   frame: 0,
 *   imageFormat: 'png', // optional: also rasterize
 * });
 * ```
 */
export const renderStillAsSvg = <
	Schema extends AnyZodObject,
	Props extends Record<string, unknown>,
>(
	options: RenderStillAsSvgOptions<Schema, Props>,
): Promise<RenderStillAsSvgResult> => {
	onlyOneRenderAtATimeQueue.ref = onlyOneRenderAtATimeQueue.ref
		.catch(() => Promise.resolve())
		.then(() =>
			internalRenderStillAsSvg<Schema, Props>({
				...options,
				delayRenderTimeoutInMilliseconds:
					options.delayRenderTimeoutInMilliseconds ?? 30000,
				logLevel: options.logLevel ?? window.remotion_logLevel ?? 'info',
				schema: options.schema ?? undefined,
				signal: options.signal ?? null,
				scale: options.scale ?? 1,
				imageFormat: options.imageFormat ?? null,
			}),
		);

	return onlyOneRenderAtATimeQueue.ref as Promise<RenderStillAsSvgResult>;
};
