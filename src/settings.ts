import { App, PluginSettingTab, Setting } from "obsidian";
import type LiquidGlassPlugin from "./main";

export interface LiquidGlassSettings {
	enabled: boolean;
	batterySaver: boolean;
	tintLevel: number;         // 0 (Clear) to 100 (Tinted/Frosted)
	blurRadius: number;        // px (0 - 32)
	refractionDepth: number;   // 0 - 20
	rimIntensity: number;      // 0 - 100 (%)
	chromaticDispersion: boolean;
	pointerSpecular: boolean;
	slideOverSidebars: boolean;
	sidebarWidth: number;      // px (240 - 480)
	glassViewHeaders: boolean;
	glassModals: boolean;
	glassStatusBar: boolean;
	glassRibbon: boolean;
}

export const DEFAULT_SETTINGS: LiquidGlassSettings = {
	enabled: true,
	batterySaver: true,
	tintLevel: 28,
	blurRadius: 14,
	refractionDepth: 12,
	rimIntensity: 80,
	chromaticDispersion: false,
	pointerSpecular: false,
	slideOverSidebars: true,
	sidebarWidth: 300,
	glassViewHeaders: true,
	glassModals: true,
	glassStatusBar: true,
	glassRibbon: true,
};

export class LiquidGlassSettingTab extends PluginSettingTab {
	plugin: LiquidGlassPlugin;

	constructor(app: App, plugin: LiquidGlassPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName("Enable Liquid Glass")
			.setDesc("Apply specular glass materials and refraction across configured workspace surfaces.")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.enabled).onChange(async (value) => {
					this.plugin.settings.enabled = value;
					await this.plugin.saveSettings();
				})
			);

		new Setting(containerEl)
			.setName("Performance / battery saver")
			.setDesc("Disable multi-channel chromatic dispersion, pointer tracking, and high-frequency resize rebuilds.")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.batterySaver).onChange(async (value) => {
					this.plugin.settings.batterySaver = value;
					await this.plugin.saveSettings();
					this.display();
				})
			);

		new Setting(containerEl).setName("Optics").setHeading();

		new Setting(containerEl)
			.setName("Clear-to-tinted balance")
			.setDesc("Shift material from clear optical glass (0) toward frosted tinted glass (100) for higher text contrast.")
			.addSlider((slider) =>
				slider
					.setLimits(0, 100, 2)
					.setValue(this.plugin.settings.tintLevel)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.tintLevel = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Backdrop blur radius")
			.setDesc("Blur radius in pixels. Values at or below 16 px keep scrolling smooth.")
			.addSlider((slider) =>
				slider
					.setLimits(0, 32, 1)
					.setValue(this.plugin.settings.blurRadius)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.blurRadius = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Edge refraction depth")
			.setDesc("Intensity of curved bezel pixel bending on supported Chromium desktop builds.")
			.addSlider((slider) =>
				slider
					.setLimits(0, 20, 1)
					.setValue(this.plugin.settings.refractionDepth)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.refractionDepth = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Specular rim intensity")
			.setDesc("Brightness of the 1 px lit top and bottom glass edge highlights.")
			.addSlider((slider) =>
				slider
					.setLimits(0, 100, 5)
					.setValue(this.plugin.settings.rimIntensity)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.rimIntensity = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Chromatic dispersion")
			.setDesc("Subtle RGB prism fringing along curved panel edges. Disabled automatically when battery saver is active.")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.chromaticDispersion)
					.setDisabled(this.plugin.settings.batterySaver)
					.onChange(async (value) => {
						this.plugin.settings.chromaticDispersion = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Cursor specular highlight")
			.setDesc("Track pointer movement to cast a subtle directional sheen across glass panels.")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.pointerSpecular)
					.setDisabled(this.plugin.settings.batterySaver)
					.onChange(async (value) => {
						this.plugin.settings.pointerSpecular = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl).setName("Workspace surfaces").setHeading();

		new Setting(containerEl)
			.setName("Slide-over translucent sidebars")
			.setDesc("Float left and right sidebars as translucent drawers over the editor so notes refract behind them.")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.slideOverSidebars).onChange(async (value) => {
					this.plugin.settings.slideOverSidebars = value;
					await this.plugin.saveSettings();
				})
			);

		new Setting(containerEl)
			.setName("Slide-over sidebar width")
			.setDesc("Width in pixels for floating left and right sidebar drawers.")
			.addSlider((slider) =>
				slider
					.setLimits(240, 480, 10)
					.setValue(this.plugin.settings.sidebarWidth)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.sidebarWidth = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Note view headers")
			.setDesc("Render note title bars as floating translucent glass capsules.")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.glassViewHeaders).onChange(async (value) => {
					this.plugin.settings.glassViewHeaders = value;
					await this.plugin.saveSettings();
				})
			);

		new Setting(containerEl)
			.setName("Modals, menus, and popovers")
			.setDesc("Apply refractive lens glass to command palette, quick switcher, and floating menus.")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.glassModals).onChange(async (value) => {
					this.plugin.settings.glassModals = value;
					await this.plugin.saveSettings();
				})
			);

		new Setting(containerEl)
			.setName("Floating status bar")
			.setDesc("Style the bottom status bar as a rounded glass pill.")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.glassStatusBar).onChange(async (value) => {
					this.plugin.settings.glassStatusBar = value;
					await this.plugin.saveSettings();
				})
			);

		new Setting(containerEl)
			.setName("Workspace ribbon")
			.setDesc("Apply subtle glass tint and specular border to the side dock ribbon.")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.glassRibbon).onChange(async (value) => {
					this.plugin.settings.glassRibbon = value;
					await this.plugin.saveSettings();
				})
			);
	}
}
