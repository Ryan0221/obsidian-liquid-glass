export class PointerSpecularController {
	private activeDocs = new Set<Document>();
	private rafPending = new WeakSet<Document>();
	private lastCoords = new WeakMap<Document, { x: number; y: number }>();
	private listeners = new Map<Document, (evt: PointerEvent) => void>();

	public attach(doc: Document): void {
		if (this.activeDocs.has(doc)) return;

		const handler = (evt: PointerEvent) => {
			if (evt.pointerType === "touch") return;
			this.lastCoords.set(doc, { x: evt.clientX, y: evt.clientY });

			if (!this.rafPending.has(doc)) {
				this.rafPending.add(doc);
				doc.defaultView?.requestAnimationFrame(() => {
					const coords = this.lastCoords.get(doc);
					if (coords) {
						doc.documentElement.style.setProperty("--lg-pointer-x", `${coords.x}px`);
						doc.documentElement.style.setProperty("--lg-pointer-y", `${coords.y}px`);
					}
					this.rafPending.delete(doc);
				});
			}
		};

		doc.addEventListener("pointermove", handler, { passive: true });
		this.listeners.set(doc, handler);
		this.activeDocs.add(doc);
	}

	public detach(doc: Document): void {
		const handler = this.listeners.get(doc);
		if (handler) {
			doc.removeEventListener("pointermove", handler);
			this.listeners.delete(doc);
		}
		doc.documentElement.style.removeProperty("--lg-pointer-x");
		doc.documentElement.style.removeProperty("--lg-pointer-y");
		this.rafPending.delete(doc);
		this.lastCoords.delete(doc);
		this.activeDocs.delete(doc);
	}

	public detachAll(): void {
		for (const doc of Array.from(this.activeDocs)) {
			this.detach(doc);
		}
	}
}
