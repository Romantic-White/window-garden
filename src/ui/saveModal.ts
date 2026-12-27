import { PLANTS } from '../data/plants';
import { POTS } from '../data/pots';
import { SLOTS } from '../data/slots';
import type { GardenStore } from '../sim/garden';
import {
  buildSaveSummary,
  copyTextWithFallback,
  downloadSaveFile,
  encodeSaveCode,
  formatExportTimeDisplay,
  parseSaveImport,
  writeImportedSave,
  type SaveImportResult,
} from '../sim/saveTransfer';

type ValidImportPreview = Extract<SaveImportResult, { ok: true }>;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export class SaveManagerModal {
  private root: HTMLElement;
  private store: GardenStore;
  private onImported: () => void;
  private onToast: (msg: string) => void;

  private isOpen = false;
  private exportCode = '';
  private importInputText = '';
  private statusHint: { kind: 'info' | 'ok' | 'error'; text: string } | null = null;
  private pendingPreview: ValidImportPreview | null = null;
  private openToken = 0;
  private verifyToken = 0;

  constructor(
    root: HTMLElement,
    store: GardenStore,
    callbacks: { onImported: () => void; onToast: (msg: string) => void },
  ) {
    this.root = root;
    this.store = store;
    this.onImported = callbacks.onImported;
    this.onToast = callbacks.onToast;

    this.root.addEventListener('click', (e) => this.handleClick(e));
    this.root.addEventListener('input', (e) => this.handleInput(e));
    this.root.addEventListener('change', (e) => this.handleFileChange(e));
    this.render();
  }

  get opened(): boolean {
    return this.isOpen;
  }

  open(): void {
    this.isOpen = true;
    const token = ++this.openToken;
    this.exportCode = '';
    this.importInputText = '';
    this.statusHint = null;
    this.pendingPreview = null;
    this.render();
    void encodeSaveCode(this.store.state).then((code) => {
      if (!this.isOpen || token !== this.openToken) return;
      this.exportCode = code;
      const ta = this.root.querySelector<HTMLTextAreaElement>('#wg-export-code');
      const tag = this.root.querySelector<HTMLElement>('[data-role="wg-code-meta"]');
      if (ta) ta.value = code;
      if (tag) {
        const isV2 = code.startsWith('WGARD2:');
        tag.textContent = `${isV2 ? '精简压缩' : '标准码'} · ${code.length} 字符`;
      }
    });
  }

  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.statusHint = null;
    this.pendingPreview = null;
    this.render();
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  render(): void {
    if (!this.isOpen) {
      this.root.innerHTML = '';
      return;
    }

    const cur = buildSaveSummary(this.store.state);

    this.root.innerHTML = `
      <div class="save-modal-backdrop" data-save-action="close"></div>
      <div class="save-modal" role="dialog" aria-modal="true" aria-label="拾光窗台存档管理">
        <div class="save-modal-header">
          <div class="save-modal-title-wrap">
            <h2 class="save-modal-title">窗台存档</h2>
            <span class="save-modal-sub">跨设备 · 手机端便携备份</span>
          </div>
          <button class="drawer-close" type="button" data-save-action="close" data-tip="关闭存档窗口">×</button>
        </div>

        <div class="save-modal-body">
          <section class="save-section">
            <div class="save-section-head">
              <span class="save-section-title">当前窗台存档概览</span>
              <span class="save-section-tag tnum" data-role="wg-code-meta">${
                this.exportCode
                  ? `${this.exportCode.startsWith('WGARD2:') ? '精简压缩' : '标准码'} · ${this.exportCode.length} 字符`
                  : '生成中…'
              }</span>
            </div>
            <div class="save-stats-grid">
              <div class="save-stat-cell">
                <span class="save-stat-label">阳光露珠</span>
                <strong class="save-stat-val tnum">${cur.dew}</strong>
              </div>
              <div class="save-stat-cell">
                <span class="save-stat-label">在养盆栽</span>
                <strong class="save-stat-val tnum">${cur.placedCount} / ${SLOTS.length}</strong>
              </div>
              <div class="save-stat-cell">
                <span class="save-stat-label">已解锁花草</span>
                <strong class="save-stat-val tnum">${cur.ownedPlantsCount} / ${PLANTS.length}</strong>
              </div>
              <div class="save-stat-cell">
                <span class="save-stat-label">已解锁花盆</span>
                <strong class="save-stat-val tnum">${cur.ownedPotsCount} / ${POTS.length}</strong>
              </div>
            </div>

            <label class="save-field-label" for="wg-export-code">单行存档码（复制后可跨浏览器或发到手机恢复）</label>
            <textarea
              id="wg-export-code"
              class="save-textarea save-export-textarea"
              readonly
              rows="3"
              spellcheck="false"
              autocomplete="off"
            >${escapeHtml(this.exportCode || '正在压缩生成精简存档码…')}</textarea>

            <div class="save-btn-row">
              <button class="action-btn save-btn-flex" type="button" data-save-action="copy-code" data-tip="将单行存档码复制到剪贴板">复制存档码</button>
              <button class="save-ghost-btn" type="button" data-save-action="select-code" data-tip="一键选中全部存档码，便于手机端手动复制">全选</button>
              <button class="save-ghost-btn" type="button" data-save-action="download-file" data-tip="下载 .json 存档文件到本地保存">导出存档文件 (.json)</button>
            </div>
          </section>

          <section class="save-section">
            <div class="save-section-head">
              <span class="save-section-title">导入已有存档</span>
              <span class="save-section-tag">兼容 WGARD2 / 旧版 WGARD1 / .json</span>
            </div>

            <div class="save-btn-row save-import-tools">
              <button class="save-ghost-btn save-btn-flex" type="button" data-save-action="pick-file" data-tip="从本机或手机相册/文件中选择 .json 存档">选择存档文件导入</button>
              <button class="save-ghost-btn" type="button" data-save-action="read-clipboard" data-tip="读取剪贴板中的存档码或 JSON">读取剪贴板</button>
              <input
                id="wg-import-file"
                class="save-file-input"
                type="file"
                accept=".json,.txt,application/json,text/plain"
              />
            </div>

            <label class="save-field-label" for="wg-import-input">粘贴存档码或 JSON 原文</label>
            <textarea
              id="wg-import-input"
              class="save-textarea"
              rows="3"
              spellcheck="false"
              autocomplete="off"
              placeholder="在此粘贴 WGARD2: / 旧版 WGARD1: 存档码，或粘贴导出的 .json 文本"
            >${escapeHtml(this.importInputText)}</textarea>

            <div class="save-btn-row">
              <button class="action-btn save-btn-flex" type="button" data-save-action="verify-import" data-tip="检验存档完整性并预览内容，确认前不会改动当前窗台">校验并预览</button>
              ${
                this.importInputText.trim()
                  ? `<button class="save-ghost-btn" type="button" data-save-action="clear-import">清空</button>`
                  : ''
              }
            </div>

            ${
              this.statusHint
                ? `<div class="save-hint save-hint-${this.statusHint.kind}" role="status">${escapeHtml(this.statusHint.text)}</div>`
                : ''
            }

            ${
              this.pendingPreview
                ? `
              <div class="save-preview-card">
                <div class="save-preview-head">
                  <span class="save-preview-badge">校验通过 · 待导入预览</span>
                  <span class="save-preview-time">导出于 ${escapeHtml(formatExportTimeDisplay(this.pendingPreview.exportedAt))}</span>
                </div>
                <div class="save-preview-grid">
                  <div><span>阳光露珠</span><strong>${this.pendingPreview.summary.dew}</strong></div>
                  <div><span>在养盆栽</span><strong>${this.pendingPreview.summary.placedCount} / ${SLOTS.length}</strong></div>
                  <div><span>花草图鉴</span><strong>${this.pendingPreview.summary.ownedPlantsCount} / ${PLANTS.length}</strong></div>
                  <div><span>花盆图鉴</span><strong>${this.pendingPreview.summary.ownedPotsCount} / ${POTS.length}</strong></div>
                </div>
                <div class="save-preview-note">确认后将用以上窗台覆盖当前浏览器进度，请确认后再操作。</div>
                <div class="save-btn-row">
                  <button class="save-confirm-btn save-btn-flex" type="button" data-save-action="confirm-import">确认覆盖当前窗台</button>
                  <button class="save-ghost-btn" type="button" data-save-action="cancel-preview">取消</button>
                </div>
              </div>
            `
                : ''
            }
          </section>
        </div>
      </div>
    `;
  }

  private handleInput(e: Event): void {
    const target = e.target as HTMLElement | null;
    if (target && target.id === 'wg-import-input') {
      this.verifyToken++;
      this.importInputText = (target as HTMLTextAreaElement).value;
      if (this.pendingPreview || this.statusHint) {
        this.pendingPreview = null;
        this.statusHint = null;
        const previewEl = this.root.querySelector('.save-preview-card');
        if (previewEl) previewEl.remove();
        const hintEl = this.root.querySelector('.save-hint');
        if (hintEl) hintEl.remove();
      }
    }
  }

  private async handleFileChange(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement | null;
    if (!input || input.id !== 'wg-import-file') return;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      this.importInputText = text;
      await this.verifyAndPreview(text);
    } catch {
      this.pendingPreview = null;
      this.statusHint = {
        kind: 'error',
        text: '读取所选文件失败，请确认文件可访问后重试。',
      };
      this.render();
    }
  }

  private async verifyAndPreview(rawText: string): Promise<void> {
    const token = ++this.verifyToken;
    const result = await parseSaveImport(rawText);
    if (!this.isOpen || token !== this.verifyToken) return;
    if (!result.ok) {
      this.pendingPreview = null;
      this.statusHint = { kind: 'error', text: result.error };
      this.render();
      return;
    }

    this.pendingPreview = result;
    this.statusHint = null;
    this.render();
  }

  private async handleClick(e: MouseEvent): Promise<void> {
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-save-action]');
    if (!target) return;
    const action = target.dataset.saveAction;

    switch (action) {
      case 'close':
        this.close();
        break;
      case 'copy-code': {
        this.exportCode = await encodeSaveCode(this.store.state);
        const copied = await copyTextWithFallback(this.exportCode);
        if (copied) {
          this.statusHint = {
            kind: 'ok',
            text: `存档码已复制（${this.exportCode.length} 字符），可随时粘贴保存或发往其他设备。`,
          };
          this.onToast('窗台存档码已复制');
        } else {
          this.statusHint = {
            kind: 'info',
            text: '当前浏览器限制自动复制，请点「全选」后手动长按或按 Ctrl+C 复制。',
          };
        }
        this.render();
        break;
      }
      case 'select-code': {
        const ta = this.root.querySelector<HTMLTextAreaElement>('#wg-export-code');
        if (ta) {
          ta.focus();
          ta.select();
          ta.setSelectionRange(0, ta.value.length);
        }
        break;
      }
      case 'download-file': {
        const filename = downloadSaveFile(this.store.state);
        this.statusHint = {
          kind: 'ok',
          text: `已开始导出存档文件：${filename}`,
        };
        this.onToast('已导出窗台存档文件');
        this.render();
        break;
      }
      case 'pick-file': {
        const input = this.root.querySelector<HTMLInputElement>('#wg-import-file');
        input?.click();
        break;
      }
      case 'read-clipboard': {
        if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
          this.statusHint = {
            kind: 'info',
            text: '当前浏览器不支持一键读取剪贴板，请直接长按或点入下方输入框粘贴。',
          };
          this.render();
          return;
        }
        try {
          const clipText = await navigator.clipboard.readText();
          if (!clipText.trim()) {
            this.statusHint = {
              kind: 'info',
              text: '剪贴板暂时为空，请先复制存档码或 JSON 内容。',
            };
            this.render();
            return;
          }
          this.importInputText = clipText;
          await this.verifyAndPreview(clipText);
        } catch {
          this.statusHint = {
            kind: 'info',
            text: '当前浏览器限制自动读取剪贴板，请直接长按或点入下方输入框粘贴。',
          };
          this.render();
        }
        break;
      }
      case 'verify-import': {
        const ta = this.root.querySelector<HTMLTextAreaElement>('#wg-import-input');
        const text = ta ? ta.value : this.importInputText;
        this.importInputText = text;
        await this.verifyAndPreview(text);
        break;
      }
      case 'clear-import': {
        this.importInputText = '';
        this.pendingPreview = null;
        this.statusHint = null;
        this.render();
        break;
      }
      case 'cancel-preview': {
        this.pendingPreview = null;
        this.statusHint = null;
        this.render();
        break;
      }
      case 'confirm-import': {
        if (!this.pendingPreview) return;
        writeImportedSave(this.pendingPreview.normalizedData);
        this.pendingPreview = null;
        this.statusHint = null;
        this.isOpen = false;
        this.render();
        this.onImported();
        break;
      }
    }
  }
}
