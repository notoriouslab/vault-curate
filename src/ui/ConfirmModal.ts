// 044 D2: a plain OK / Cancel confirmation. Only OK runs the action; Esc,
// the X and a backdrop click all count as Cancel (same shape as
// ProviderSwitchModal in settings.ts).

import { App, Modal } from "obsidian";
import { t } from "../i18n";

export class ConfirmModal extends Modal {
    private decided = false;

    constructor(
        app: App,
        private message: string,
        private onConfirm: () => void,
    ) {
        super(app);
    }

    onOpen(): void {
        this.contentEl.createEl("p", { text: this.message });
        const btnRow = this.contentEl.createDiv({ cls: "vault-curate-modal-btnrow" });
        const cancelBtn = btnRow.createEl("button", { text: t.confirmCancel });
        cancelBtn.addEventListener("click", () => this.close());
        const okBtn = btnRow.createEl("button", { text: t.confirmOk });
        okBtn.addClass("mod-cta");
        okBtn.addEventListener("click", () => {
            if (this.decided) return;
            this.decided = true;
            this.close();
            this.onConfirm();
        });
    }

    onClose(): void {
        this.contentEl.empty();
    }
}
