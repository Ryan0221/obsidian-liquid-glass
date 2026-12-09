import { Plugin } from "obsidian";
import {
	DEFAULT_SETTINGS,
	LiquidGlassSettings,
	LiquidGlassSettingTab,
} from "./settings";
import { LensEngine } from "./lens-engine";
import { PointerSpecularController } from "./pointer-specular";

const BODY_CLASSES = [
	"lg-enabled",
	"lg-battery-saver",
	"lg-slide-over-sidebars",
	"lg-surface-headers",
	"lg-surface-modals",
	"lg-surface-statusbar",
	"lg-surface-ribbon",
	"lg-pointer-specular",
] as const;

const ROOT_TOKENS = [
	"--lg-blur",
	"--lg-light-alpha",
	"--lg-dark-alpha",
	"--lg-rim-alpha",
	"--lg-sidebar-width",
] as const;

export default class LiquidGlassPlugin extends Plugin {
	settings: LiquidGlassSettings = { ...DEFAULT_SETTINGS };
	private lensEngine = new LensEngine();
	private pointerController = new PointerSpecularController();
	private trackedDocs = new Set<Document>();
	private resizeCleanups = new Map<Document, () => void>();
	private reducedMotionQuery: MediaQueryList | null = null;
	private reducedTransparencyQuery: MediaQueryList | null = null;

	async onload(): Promise<void> {
		await this.loadSettings();
		this.addSettingTab(new LiquidGlassSettingTab(this.app, this));

		this.reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
		this.reducedTransparencyQuery = window.matchMedia("(prefers-reduced-transparency: reduce)");

		const onMediaChange = () => this.applyState();
		this.reducedMotionQuery.addEventListener("change", onMediaChange);
		this.reducedTransparencyQuery.addEventListener("change", onMediaChange);
		this.register(() => {
			this.reducedMotionQuery?.removeEventListener("change", onMediaChange);
			this.reducedTransparencyQuery?.removeEventListener("change", onMediaChange);
		});

		this.addCommand({
			id: "toggle-liquid-glass",
			name: "Toggle Liquid Glass display",
			callback: async () => {
				this.settings.enabled = !this.settings.enabled;
				await this.saveSettings();
			},
		});

		this.addCommand({
			id: "toggle-battery-saver",
			name: "Toggle Liquid Glass battery saver",
			callback: async () => {
				this.settings.batterySaver = !this.settings.batterySaver;
				await this.saveSettings();
			},
		});

		this.addCommand({
			id: "toggle-slide-over-sidebars",
			name: "Toggle slide-over translucent sidebars",
			callback: async () => {
				this.settings.slideOverSidebars = !this.settings.slideOverSidebars;
				await this.saveSettings();
			},
		});

		this.app.workspace.onLayoutReady(() => {
			this.trackedDocs.add(document);
			this.applyState();
			// Notify Style Settings plugin to parse /* @settings */ block in styles.css
			this.app.workspace.trigger("parse-style-settings");
		});

		this.registerEvent(
			this.app.workspace.on("window-open", (_win, windowObj) => {
				this.trackedDocs.add(windowObj.document);
				this.applyToDocument(windowObj.document);
			})
		);

		this.registerEvent(
			this.app.workspace.on("window-close", (_win, windowObj) => {
				this.cleanupDocument(windowObj.document);
				this.trackedDocs.delete(windowObj.document);
			})
		);
	}

	onunload(): void {
		this.pointerController.detachAll();
		for (const doc of Array.from(this.trackedDocs)) {
			this.cleanupDocument(doc);
		}
		this.trackedDocs.clear();
		this.lensEngine.destroyAll();
	}

	async loadSettings(): Promise<void> {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
		this.applyState();
	}

	private applyState(): void {
		if (this.trackedDocs.size === 0) {
			this.trackedDocs.add(document);
		}
		for (const doc of this.trackedDocs) {
			this.applyToDocument(doc);
		}
	}

	private ensureResizeListener(doc: Document): void {
		if (this.resizeCleanups.has(doc)) return;
		const win = doc.defaultView;
		if (!win) return;

		let timer: number | null = null;
		const onResize = () => {
			if (this.settings.batterySaver || !this.settings.enabled) return;
			if (timer !== null) win.clearTimeout(timer);
			timer = win.setTimeout(() => {
				timer = null;
				this.applyToDocument(doc);
			}, 200);
		};

		win.addEventListener("resize", onResize, { passive: true });
		this.resizeCleanups.set(doc, () => {
			if (timer !== null) win.clearTimeout(timer);
			win.removeEventListener("resize", onResize);
		});
	}

	private applyToDocument(doc: Document): void {
		const body = doc.body;
		const rootStyle = doc.documentElement.style;
		const reduceTransparency = this.reducedTransparencyQuery?.matches ?? false;
		const reduceMotion = this.reducedMotionQuery?.matches ?? false;

		if (!this.settings.enabled || reduceTransparency) {
			this.cleanupDocument(doc);
			return;
		}

		body.classList.add("lg-enabled");
		body.classList.toggle("lg-battery-saver", this.settings.batterySaver);
		body.classList.toggle("lg-slide-over-sidebars", this.settings.slideOverSidebars);
		body.classList.toggle("lg-surface-headers", this.settings.glassViewHeaders);
		body.classList.toggle("lg-surface-modals", this.settings.glassModals);
		body.classList.toggle("lg-surface-statusbar", this.settings.glassStatusBar);
		body.classList.toggle("lg-surface-ribbon", this.settings.glassRibbon);

		const enableDispersion =
			!this.settings.batterySaver && this.settings.chromaticDispersion;
		const enablePointer =
			!this.settings.batterySaver &&
			!reduceMotion &&
			this.settings.pointerSpecular;

		body.classList.toggle("lg-pointer-specular", enablePointer);

		// Map 0-100 Clear-to-Tinted slider to adaptive background alpha.
		// Set on <html> so Style Settings overrides on <body> take precedence cleanly.
		const lightAlpha = (0.14 + (this.settings.tintLevel / 100) * 0.68).toFixed(2);
		const darkAlpha = (0.22 + (this.settings.tintLevel / 100) * 0.64).toFixed(2);
		const rimAlpha = ((this.settings.rimIntensity / 100) * 0.85).toFixed(2);

		rootStyle.setProperty("--lg-blur", `${this.settings.blurRadius}px`);
		rootStyle.setProperty("--lg-light-alpha", lightAlpha);
		rootStyle.setProperty("--lg-dark-alpha", darkAlpha);
		rootStyle.setProperty("--lg-rim-alpha", rimAlpha);
		rootStyle.setProperty("--lg-sidebar-width", `${this.settings.sidebarWidth}px`);

		const winHeight = doc.defaultView?.innerHeight ?? 512;
		this.lensEngine.syncDocumentFilters(doc, {
			width: 360,
			height: 480,
			borderRadius: 16,
			refractionDepth: this.settings.refractionDepth,
			chromaticDispersion: enableDispersion,
			sidebarWidth: this.settings.sidebarWidth,
			sidebarHeight: Math.max(240, Math.min(512, winHeight - 16)),
		});

		this.ensureResizeListener(doc);

		if (enablePointer) {
			this.pointerController.attach(doc);
		} else {
			this.pointerController.detach(doc);
		}
	}

	private cleanupDocument(doc: Document): void {
		const body = doc.body;
		const rootStyle = doc.documentElement.style;

		body.classList.remove(...BODY_CLASSES);
		for (const token of ROOT_TOKENS) {
			rootStyle.removeProperty(token);
		}

		const removeResize = this.resizeCleanups.get(doc);
		if (removeResize) {
			removeResize();
			this.resizeCleanups.delete(doc);
		}

		this.pointerController.detach(doc);
		this.lensEngine.destroyDocumentFilters(doc);
	}
}
