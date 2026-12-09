export interface LensConfig {
	width: number;
	height: number;
	borderRadius: number;
	refractionDepth: number;
	chromaticDispersion: boolean;
	sidebarWidth?: number;
	sidebarHeight?: number;
}

export class LensEngine {
	private mapCache = new Map<string, string>();
	private svgElements = new WeakMap<Document, SVGSVGElement>();
	private lastConfigKeys = new WeakMap<Document, string>();

	/**
	 * Generates or retrieves a memoized rounded-bezel displacement map Data URL.
	 * Red channel = X displacement (128 = neutral), Green channel = Y displacement (128 = neutral).
	 */
	public getDisplacementMapUrl(
		doc: Document,
		width: number,
		height: number,
		radius: number
	): string {
		const w = Math.max(32, Math.min(512, Math.round(width)));
		const h = Math.max(32, Math.min(512, Math.round(height)));
		const r = Math.max(4, Math.min(Math.floor(Math.min(w, h) / 2), Math.round(radius)));
		const key = `${w}x${h}r${r}`;

		const cached = this.mapCache.get(key);
		if (cached) return cached;

		const canvas = doc.createElement("canvas");
		canvas.width = w;
		canvas.height = h;
		const ctx = canvas.getContext("2d");
		if (!ctx) return "";

		const imgData = ctx.createImageData(w, h);
		const data = imgData.data;
		const bezelWidth = Math.max(12, Math.min(36, r * 1.15));
		const ior = 1.48; // Crown glass index of refraction

		for (let y = 0; y < h; y++) {
			for (let x = 0; x < w; x++) {
				// Signed distance to rounded rectangle interior
				const qx = Math.abs(x - w / 2) - (w / 2 - r);
				const qy = Math.abs(y - h / 2) - (h / 2 - r);
				const outsideDist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
				const insideDist = Math.min(Math.max(qx, qy), 0);
				const distFromEdge = -(outsideDist + insideDist - r);

				let dx = 0;
				let dy = 0;

				if (distFromEdge >= 0 && distFromEdge < bezelWidth) {
					// Normalized position from outer rim (0) to flat inner plateau (1)
					const t = distFromEdge / bezelWidth;
					// Circular dome slope derivative: dy/dt = (1 - t) / sqrt(1 - (1 - t)^2)
					const oneMinusT = 1 - t;
					const denom = Math.max(0.18, Math.sqrt(Math.max(0.001, 1 - oneMinusT * oneMinusT)));
					const slope = oneMinusT / denom;

					// Snell's law displacement magnitude
					const incidentAngle = Math.atan(slope);
					const refractedAngle = Math.asin(Math.sin(incidentAngle) / ior);
					const shift = Math.tan(incidentAngle - refractedAngle) * bezelWidth * 0.65;

					// Outward normal vector
					let nx = 0;
					let ny = 0;
					if (qx > 0 && qy > 0) {
						const len = Math.hypot(qx, qy) || 1;
						nx = (Math.sign(x - w / 2) * qx) / len;
						ny = (Math.sign(y - h / 2) * qy) / len;
					} else if (qx > qy) {
						nx = Math.sign(x - w / 2);
					} else {
						ny = Math.sign(y - h / 2);
					}

					dx = -nx * shift;
					dy = -ny * shift;
				}

				const idx = (y * w + x) * 4;
				data[idx] = Math.max(0, Math.min(255, Math.round(128 + dx * 3.2)));
				data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + dy * 3.2)));
				data[idx + 2] = 128;
				data[idx + 3] = 255;
			}
		}

		ctx.putImageData(imgData, 0, 0);
		const url = canvas.toDataURL("image/png");

		// Bound cache size to prevent memory bloat across resizes
		if (this.mapCache.size > 40) {
			const oldestKey = this.mapCache.keys().next().value;
			if (oldestKey) this.mapCache.delete(oldestKey);
		}
		this.mapCache.set(key, url);
		return url;
	}

	private buildFilterMarkup(
		filterId: string,
		dataUrl: string,
		baseScale: number,
		chromaticDispersion: boolean
	): string {
		if (chromaticDispersion && baseScale > 0) {
			const rScale = (baseScale * 1.16).toFixed(2);
			const gScale = baseScale.toFixed(2);
			const bScale = (baseScale * 0.84).toFixed(2);

			return `
				<filter id="${filterId}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
					<feImage href="${dataUrl}" result="dispMap" preserveAspectRatio="none" />
					<feDisplacementMap in="SourceGraphic" in2="dispMap" scale="${rScale}" xChannelSelector="R" yChannelSelector="G" result="dispR" />
					<feColorMatrix in="dispR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chanR" />
					<feDisplacementMap in="SourceGraphic" in2="dispMap" scale="${gScale}" xChannelSelector="R" yChannelSelector="G" result="dispG" />
					<feColorMatrix in="dispG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chanG" />
					<feDisplacementMap in="SourceGraphic" in2="dispMap" scale="${bScale}" xChannelSelector="R" yChannelSelector="G" result="dispB" />
					<feColorMatrix in="dispB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="chanB" />
					<feBlend in="chanR" in2="chanG" mode="screen" result="rg" />
					<feBlend in="rg" in2="chanB" mode="screen" />
				</filter>
			`;
		}

		return `
			<filter id="${filterId}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
				<feImage href="${dataUrl}" result="dispMap" preserveAspectRatio="none" />
				<feDisplacementMap in="SourceGraphic" in2="dispMap" scale="${baseScale.toFixed(2)}" xChannelSelector="R" yChannelSelector="G" />
			</filter>
		`;
	}

	/**
	 * Injects or updates the SVG filter definitions inside the target Document.
	 */
	public syncDocumentFilters(doc: Document, config: LensConfig): void {
		const sw = Math.round(config.sidebarWidth ?? 300);
		const sh = Math.round(config.sidebarHeight ?? 512);
		const configKey = [
			config.width,
			config.height,
			config.borderRadius,
			config.refractionDepth,
			config.chromaticDispersion,
			sw,
			sh,
		].join(":");

		if (this.lastConfigKeys.get(doc) === configKey && this.svgElements.has(doc)) {
			return;
		}

		let svg = this.svgElements.get(doc);
		if (!svg) {
			svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
			svg.setAttribute("id", "lg-svg-filters");
			svg.setAttribute("aria-hidden", "true");
			svg.style.position = "fixed";
			svg.style.width = "0";
			svg.style.height = "0";
			svg.style.pointerEvents = "none";
			doc.body.appendChild(svg);
			this.svgElements.set(doc, svg);
		}

		const baseScale = Math.max(0, config.refractionDepth * 1.4);
		const defaultMapUrl = this.getDisplacementMapUrl(
			doc,
			config.width,
			config.height,
			config.borderRadius
		);
		const sidebarMapUrl = this.getDisplacementMapUrl(
			doc,
			sw,
			sh,
			config.borderRadius
		);

		const defaultFilter = this.buildFilterMarkup(
			"lg-lens-filter",
			defaultMapUrl,
			baseScale,
			config.chromaticDispersion
		);
		const sidebarFilter = this.buildFilterMarkup(
			"lg-lens-sidebar",
			sidebarMapUrl,
			baseScale,
			config.chromaticDispersion
		);

		svg.innerHTML = `<defs>${defaultFilter}${sidebarFilter}</defs>`;
		this.lastConfigKeys.set(doc, configKey);
	}

	public destroyDocumentFilters(doc: Document): void {
		const svg = this.svgElements.get(doc);
		if (svg) {
			svg.remove();
			this.svgElements.delete(doc);
		}
		this.lastConfigKeys.delete(doc);
	}

	public destroyAll(): void {
		this.mapCache.clear();
	}
}
