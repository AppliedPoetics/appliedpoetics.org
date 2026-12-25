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

  async expectToast(message) {
    await expect(this.toast).toContainText(message);
  }

  async expectLogEntry(name) {
    await expect(this.changesLog).toBeVisible();
    await expect(
      this.changesLog.locator(".ws-logitem__nm").getByText(name, { exact: true })
    ).toBeVisible();
  }
}
