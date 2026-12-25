import { expect } from "@playwright/test";

export class LabPage {
  constructor(page) {
    this.page = page;
    this.editor = page.getByRole("textbox", { name: "Document text", exact: true });
    this.constraintsButton = page.getByRole("button", { name: /^Constraints/ });
    this.palette = page.getByRole("dialog", { name: "Constraints", exact: true });
    this.search = page.getByRole("textbox", { name: "Search constraints", exact: true });
    this.changesLog = page.getByRole("complementary", { name: "Changes this session", exact: true });
    this.toast = page.getByRole("status");
    this.selectionMenu = page.locator(".ws-cmenu");
  }

  async goto() {
    await this.page.goto("/lab");
    await expect(this.editor).toBeVisible();
  }

  async setText(text) {
    await this.editor.fill(text);
    await expect(this.editor).toHaveValue(text);
  }

  async expectText(text) {
    await expect(this.editor).toHaveValue(text);
  }

  async openPalette() {
    await this.constraintsButton.click();
    await expect(this.palette).toBeVisible();
    await expect(this.search).toBeFocused();
  }

  async closePalette() {
    await this.page.keyboard.press("Escape");
    await expect(this.palette).not.toBeVisible();
  }

  async searchConstraints(query) {
    await this.search.fill(query);
  }

  constraintOption(id) {
    return this.page.locator(`[data-constraint-id="${id}"]`);
  }

  contextConstraint(id) {
    return this.page.locator(`[data-context-constraint-id="${id}"]`);
  }

  async selectText(start, end) {
    await this.editor.focus();
    await this.editor.evaluate((element, offsets) => {
      element.setSelectionRange(offsets.start, offsets.end);
    }, { start, end });
    await this.editor.dispatchEvent("mouseup");
    await expect(this.selectionMenu).toBeVisible();
  }

  parameterDialog(constraint) {
    return this.page.getByRole("dialog", { name: constraint.name, exact: true });
  }

  async selectConstraint(constraint) {
    await this.searchConstraints(constraint.name);
    const option = this.constraintOption(constraint.id);
    await expect(option).toHaveCount(1);
    await option.click();
  }

  async fillParameters(constraint, values) {
    const dialog = this.parameterDialog(constraint);
    await expect(dialog).toBeVisible();

    for (const parameter of constraint.params) {
      const value = values[parameter.key];
      if (value === undefined) {
        throw new Error(`Missing ${constraint.id} parameter fixture: ${parameter.key}`);
      }
      await dialog.getByLabel(parameter.label, { exact: true }).fill(String(value));
    }

    await dialog.getByRole("button", { name: "Run constraint", exact: true }).click();
  }

  async runConstraint(constraint, values = {}) {
    await this.openPalette();
    await this.selectConstraint(constraint);
    if (constraint.params.length > 0) {
      await this.fillParameters(constraint, values);
    }
  }

  async cancelParameters(constraint) {
    const dialog = this.parameterDialog(constraint);
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(dialog).not.toBeVisible();
  }

  async undoLatest() {
    await this.changesLog.getByRole("button", { name: "Undo to this state" }).first().click();
  }

  async redoLatest() {
    await this.changesLog.getByRole("button", { name: "Redo this state" }).first().click();
  }

  async expectToast(message) {
    await expect(this.toast).toContainText(message);
  }

  async expectLogEntry(name, count = 1) {
    await expect(this.changesLog).toBeVisible();
    const entries = this.changesLog.locator(".ws-logitem__nm").getByText(name, { exact: true });
    await expect(entries).toHaveCount(count);
    await expect(entries.first()).toBeVisible();
  }
}
