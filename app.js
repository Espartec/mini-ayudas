const STORAGE_KEY = "product-enhancer-settings-v1";
const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const DEFAULT_SETTINGS = {
  width: 1080,
  height: 1080,
  vatRate: 19,
  decimalPlaces: 2,
  logoEnabled: false,
  logoDataUrl: "",
  logoName: "",
  logoPosition: "bottom-right",
  removeExternalMarks: false,
};

const state = {
  settings: loadSettings(),
  files: [],
  results: [],
  objectUrls: new Set(),
  processing: false,
  toastTimer: 0,
  editor: {
    resultId: "",
    mask: null,
    isDrawing: false,
    lastPoint: null,
    brushSize: 32,
    hasSelection: false,
    confirmResolve: null,
  },
};

const dom = {
  uploadView: document.querySelector("#uploadView"),
  progressView: document.querySelector("#progressView"),
  resultsView: document.querySelector("#resultsView"),
  vatCalculatorForm: document.querySelector("#vatCalculatorForm"),
  grossAmountInput: document.querySelector("#grossAmountInput"),
  refreshCalculatorButton: document.querySelector("#refreshCalculatorButton"),
  calculatorError: document.querySelector("#calculatorError"),
  calculatorResults: document.querySelector("#calculatorResults"),
  calculatorRateBadge: document.querySelector("#calculatorRateBadge"),
  calculatorDecimalsBadge: document.querySelector("#calculatorDecimalsBadge"),
  grossAmountOutput: document.querySelector("#grossAmountOutput"),
  netAmountOutput: document.querySelector("#netAmountOutput"),
  vatAmountOutput: document.querySelector("#vatAmountOutput"),
  dropzone: document.querySelector("#dropzone"),
  fileInput: document.querySelector("#fileInput"),
  pickFilesButton: document.querySelector("#pickFilesButton"),
  fileCount: document.querySelector("#fileCount"),
  settingsSummary: document.querySelector("#settingsSummary"),
  fileList: document.querySelector("#fileList"),
  clearQueueButton: document.querySelector("#clearQueueButton"),
  runButton: document.querySelector("#runButton"),
  progressLabel: document.querySelector("#progressLabel"),
  progressBar: document.querySelector("#progressBar"),
  progressCount: document.querySelector("#progressCount"),
  resultSummary: document.querySelector("#resultSummary"),
  gallery: document.querySelector("#gallery"),
  downloadAllButton: document.querySelector("#downloadAllButton"),
  resumeButton: document.querySelector("#resumeButton"),
  settingsButton: document.querySelector("#settingsButton"),
  settingsScrim: document.querySelector("#settingsScrim"),
  settingsPanel: document.querySelector("#settingsPanel"),
  closeSettingsButton: document.querySelector("#closeSettingsButton"),
  vatRateInput: document.querySelector("#vatRateInput"),
  decimalPlacesInput: document.querySelector("#decimalPlacesInput"),
  sizePresets: document.querySelector("#sizePresets"),
  customWidth: document.querySelector("#customWidth"),
  customHeight: document.querySelector("#customHeight"),
  cleanupToggle: document.querySelector("#cleanupToggle"),
  cleanupToggleLabel: document.querySelector("#cleanupToggleLabel"),
  logoToggle: document.querySelector("#logoToggle"),
  logoToggleLabel: document.querySelector("#logoToggleLabel"),
  logoTools: document.querySelector("#logoTools"),
  logoInput: document.querySelector("#logoInput"),
  logoPreview: document.querySelector("#logoPreview"),
  logoName: document.querySelector("#logoName"),
  removeLogoButton: document.querySelector("#removeLogoButton"),
  logoPositions: document.querySelector("#logoPositions"),
  lightbox: document.querySelector("#lightbox"),
  lightboxImage: document.querySelector("#lightboxImage"),
  closeLightboxButton: document.querySelector("#closeLightboxButton"),
  editorModal: document.querySelector("#editorModal"),
  editorFileName: document.querySelector("#editorFileName"),
  closeEditorButton: document.querySelector("#closeEditorButton"),
  brushSize: document.querySelector("#brushSize"),
  clearSelectionButton: document.querySelector("#clearSelectionButton"),
  eraseSelectionButton: document.querySelector("#eraseSelectionButton"),
  removeBackgroundButton: document.querySelector("#removeBackgroundButton"),
  addWhiteBackgroundButton: document.querySelector("#addWhiteBackgroundButton"),
  editorImageCanvas: document.querySelector("#editorImageCanvas"),
  editorMaskCanvas: document.querySelector("#editorMaskCanvas"),
  confirmScrim: document.querySelector("#confirmScrim"),
  cancelEraseButton: document.querySelector("#cancelEraseButton"),
  confirmEraseButton: document.querySelector("#confirmEraseButton"),
  toast: document.querySelector("#toast"),
};

initialize();

function initialize() {
  bindEvents();
  renderSettings();
  renderFileList();
  showView("upload");
}

function bindEvents() {
  dom.vatCalculatorForm.addEventListener("submit", handleCalculatorSubmit);
  dom.grossAmountInput.addEventListener("input", () => {
    dom.calculatorError.textContent = "";
  });
  dom.refreshCalculatorButton.addEventListener("click", resetCalculator);
  dom.calculatorResults.addEventListener("click", handleCalculatorCopy);
  dom.vatRateInput.addEventListener("input", handleCalculatorSettingsInput);
  dom.decimalPlacesInput.addEventListener("input", handleCalculatorSettingsInput);
  dom.vatRateInput.addEventListener("change", commitCalculatorSettingsInputs);
  dom.decimalPlacesInput.addEventListener("change", commitCalculatorSettingsInputs);

  dom.pickFilesButton.addEventListener("click", () => dom.fileInput.click());
  dom.dropzone.addEventListener("click", (event) => {
    if (event.target !== dom.pickFilesButton && !dom.pickFilesButton.contains(event.target)) {
      dom.fileInput.click();
    }
  });
  dom.dropzone.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      dom.fileInput.click();
    }
  });
  dom.fileInput.addEventListener("change", () => {
    addFiles(dom.fileInput.files);
    dom.fileInput.value = "";
  });

  ["dragenter", "dragover"].forEach((eventName) => {
    dom.dropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dom.dropzone.classList.add("is-dragover");
    });
  });
  ["dragleave", "drop"].forEach((eventName) => {
    dom.dropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dom.dropzone.classList.remove("is-dragover");
    });
  });
  dom.dropzone.addEventListener("drop", (event) => addFiles(event.dataTransfer.files));

  dom.clearQueueButton.addEventListener("click", () => {
    clearBatch();
    showToast("Lote limpiado. La configuración se conserva.");
  });
  dom.runButton.addEventListener("click", processBatch);
  dom.downloadAllButton.addEventListener("click", downloadAllResults);
  dom.resumeButton.addEventListener("click", () => {
    clearBatch();
    showView("upload");
    showToast("Listo para un nuevo lote.");
  });

  dom.settingsButton.addEventListener("click", openSettings);
  dom.closeSettingsButton.addEventListener("click", closeSettings);
  dom.settingsScrim.addEventListener("click", closeSettings);

  dom.sizePresets.addEventListener("click", (event) => {
    const button = event.target.closest("[data-size]");
    if (!button) return;
    const [width, height] = button.dataset.size.split("x").map(Number);
    updateSettings({ width, height });
  });

  dom.customWidth.addEventListener("input", () => updateCustomSize("width", dom.customWidth.value));
  dom.customHeight.addEventListener("input", () => updateCustomSize("height", dom.customHeight.value));

  dom.cleanupToggle.addEventListener("change", () => {
    updateSettings({ removeExternalMarks: dom.cleanupToggle.checked });
  });

  dom.logoToggle.addEventListener("change", () => {
    updateSettings({ logoEnabled: dom.logoToggle.checked });
  });
  dom.logoInput.addEventListener("change", handleLogoUpload);
  dom.removeLogoButton.addEventListener("click", () => {
    updateSettings({ logoDataUrl: "", logoName: "" });
    dom.logoInput.value = "";
    showToast("Logo eliminado. La posición se conserva.");
  });
  dom.logoPositions.addEventListener("click", (event) => {
    const button = event.target.closest("[data-position]");
    if (!button) return;
    updateSettings({ logoPosition: button.dataset.position });
  });

  dom.gallery.addEventListener("click", (event) => {
    const edit = event.target.closest("[data-edit-id]");
    const preview = event.target.closest("[data-preview-id]");
    const download = event.target.closest("[data-download-id]");
    if (edit) {
      const result = state.results.find((item) => item.id === edit.dataset.editId);
      if (result) openEditor(result);
      return;
    }
    if (download) {
      const result = state.results.find((item) => item.id === download.dataset.downloadId);
      if (result) downloadBlob(result.blob, result.fileName);
      return;
    }
    if (preview) {
      const result = state.results.find((item) => item.id === preview.dataset.previewId);
      if (result) openLightbox(result.url);
    }
  });
  dom.closeLightboxButton.addEventListener("click", closeLightbox);
  dom.lightbox.addEventListener("click", (event) => {
    if (event.target === dom.lightbox) closeLightbox();
  });
  dom.closeEditorButton.addEventListener("click", closeEditor);
  dom.brushSize.addEventListener("input", () => {
    state.editor.brushSize = Number(dom.brushSize.value);
  });
  dom.clearSelectionButton.addEventListener("click", clearEditorSelection);
  dom.eraseSelectionButton.addEventListener("click", eraseEditorSelection);
  dom.removeBackgroundButton.addEventListener("click", removeEditorBackground);
  dom.addWhiteBackgroundButton.addEventListener("click", addEditorWhiteBackground);
  dom.editorMaskCanvas.addEventListener("pointerdown", startEditorSelection);
  dom.editorMaskCanvas.addEventListener("pointermove", moveEditorSelection);
  dom.editorMaskCanvas.addEventListener("pointerup", finishEditorSelection);
  dom.editorMaskCanvas.addEventListener("pointercancel", finishEditorSelection);
  dom.cancelEraseButton.addEventListener("click", () => resolveEraseConfirmation(false));
  dom.confirmEraseButton.addEventListener("click", () => resolveEraseConfirmation(true));
  dom.confirmScrim.addEventListener("click", (event) => {
    if (event.target === dom.confirmScrim) resolveEraseConfirmation(false);
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (!dom.confirmScrim.classList.contains("hidden")) {
        resolveEraseConfirmation(false);
        return;
      }
      closeEditor();
      closeLightbox();
      closeSettings();
    }
  });
}

function loadSettings() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "{}");
    const width = sanitizeDimension(saved.width, DEFAULT_SETTINGS.width);
    const height = sanitizeDimension(saved.height, DEFAULT_SETTINGS.height);
    const vatRate = sanitizeVatRate(saved.vatRate, DEFAULT_SETTINGS.vatRate);
    const decimalPlaces = sanitizeDecimalPlaces(saved.decimalPlaces, DEFAULT_SETTINGS.decimalPlaces);
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      width,
      height,
      vatRate,
      decimalPlaces,
      logoEnabled: Boolean(saved.logoEnabled),
      logoDataUrl: typeof saved.logoDataUrl === "string" ? saved.logoDataUrl : "",
      logoName: typeof saved.logoName === "string" ? saved.logoName : "",
      removeExternalMarks: Boolean(saved.removeExternalMarks),
      logoPosition: isValidLogoPosition(saved.logoPosition)
        ? saved.logoPosition
        : DEFAULT_SETTINGS.logoPosition,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings() {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state.settings));
  } catch (error) {
    console.warn("No se pudo guardar la configuración en sessionStorage.", error);
  }
}

function updateSettings(patch) {
  state.settings = { ...state.settings, ...patch };
  saveSettings();
  renderSettings();
}

function updateCustomSize(key, value) {
  const next = sanitizeDimension(Number(value), state.settings[key]);
  updateSettings({ [key]: next });
}

function sanitizeDimension(value, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(256, Math.min(4096, Math.round(number)));
}

function sanitizeVatRate(value, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(0, Math.min(100, Math.round(number * 100) / 100));
}

function sanitizeDecimalPlaces(value, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(0, Math.min(6, Math.round(number)));
}

function isValidLogoPosition(position) {
  return ["top-left", "top-right", "bottom-left", "bottom-right", "center"].includes(position);
}

function renderSettings() {
  dom.vatRateInput.value = state.settings.vatRate;
  dom.decimalPlacesInput.value = state.settings.decimalPlaces;
  renderCalculatorSettingBadges();

  dom.customWidth.value = state.settings.width;
  dom.customHeight.value = state.settings.height;
  renderSettingsSummary();

  dom.sizePresets.querySelectorAll("[data-size]").forEach((button) => {
    button.classList.toggle(
      "is-active",
      button.dataset.size === `${state.settings.width}x${state.settings.height}`,
    );
  });

  dom.cleanupToggle.checked = state.settings.removeExternalMarks;
  dom.cleanupToggleLabel.textContent = state.settings.removeExternalMarks ? "Activado" : "Desactivado";

  dom.logoToggle.checked = state.settings.logoEnabled;
  dom.logoToggleLabel.textContent = state.settings.logoEnabled ? "Activado" : "Desactivado";
  dom.logoTools.style.opacity = state.settings.logoEnabled ? "1" : "0.55";

  dom.logoName.textContent = state.settings.logoName || "Cargar PNG";
  if (state.settings.logoDataUrl) {
    dom.logoPreview.innerHTML = `<img src="${state.settings.logoDataUrl}" alt="Logo cargado" />`;
  } else {
    dom.logoPreview.innerHTML = `
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm2 4v8h10V8H7Zm2 2h6v4H9v-4Z" />
      </svg>
    `;
  }

  dom.logoPositions.querySelectorAll("[data-position]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.position === state.settings.logoPosition);
  });
  renderFileList();
  recalculateCalculatorIfReady();
}

function renderCalculatorSettingBadges() {
  dom.calculatorRateBadge.textContent = `${formatRateLabel(state.settings.vatRate)}%`;
  dom.calculatorDecimalsBadge.textContent = String(state.settings.decimalPlaces);
}

function handleCalculatorSettingsInput() {
  const nextRate = Number(dom.vatRateInput.value);
  const nextDecimals = Number(dom.decimalPlacesInput.value);
  const patch = {};

  if (Number.isFinite(nextRate)) {
    patch.vatRate = sanitizeVatRate(nextRate, state.settings.vatRate);
  }
  if (Number.isFinite(nextDecimals)) {
    patch.decimalPlaces = sanitizeDecimalPlaces(nextDecimals, state.settings.decimalPlaces);
  }
  if (!Object.keys(patch).length) return;

  state.settings = { ...state.settings, ...patch };
  saveSettings();
  renderCalculatorSettingBadges();
  recalculateCalculatorIfReady();
}

function commitCalculatorSettingsInputs() {
  dom.vatRateInput.value = state.settings.vatRate;
  dom.decimalPlacesInput.value = state.settings.decimalPlaces;
}

function recalculateCalculatorIfReady() {
  if (dom.grossAmountInput.value.trim() && dom.netAmountOutput.textContent !== "--") {
    calculateVat();
  }
}

function renderSettingsSummary() {
  const parts = [`Salida ${state.settings.width} x ${state.settings.height} px`];
  if (state.settings.removeExternalMarks) parts.push("limpieza activa");
  if (state.settings.logoEnabled) parts.push("logo activo");
  dom.settingsSummary.textContent = parts.join(" · ");
}

function handleCalculatorSubmit(event) {
  event.preventDefault();
  calculateVat();
}

function calculateVat() {
  const gross = parseDecimalInput(dom.grossAmountInput.value);
  if (!gross || gross.value <= 0n) {
    setCalculatorError("Ingresa un valor mayor que 0.");
    clearCalculatorResults();
    return;
  }

  const rate = parseDecimalInput(String(state.settings.vatRate));
  if (!rate || rate.value < 0n) {
    setCalculatorError("Configura una tasa de IVA válida.");
    clearCalculatorResults();
    return;
  }

  const decimals = state.settings.decimalPlaces;
  const grossScale = pow10BigInt(gross.scale);
  const rateScale = pow10BigInt(rate.scale);
  const rateBase = 100n * rateScale;
  const rateDenominator = rateBase + rate.value;

  if (rateDenominator <= 0n) {
    setCalculatorError("La tasa de IVA no permite calcular el valor.");
    clearCalculatorResults();
    return;
  }

  const commonDenominator = grossScale * rateDenominator;
  const values = {
    gross: formatCurrencyRational(gross.value, grossScale, decimals),
    net: formatCurrencyRational(gross.value * rateBase, commonDenominator, decimals),
    vat: formatCurrencyRational(gross.value * rate.value, commonDenominator, decimals),
  };

  dom.grossAmountOutput.textContent = values.gross;
  dom.netAmountOutput.textContent = values.net;
  dom.vatAmountOutput.textContent = values.vat;
  setCalculatorCopyValues(values);
  setCalculatorError("");
}

function resetCalculator() {
  dom.grossAmountInput.value = "";
  setCalculatorError("");
  clearCalculatorResults();
  dom.grossAmountInput.focus();
}

function clearCalculatorResults() {
  dom.grossAmountOutput.textContent = "--";
  dom.netAmountOutput.textContent = "--";
  dom.vatAmountOutput.textContent = "--";
  setCalculatorCopyValues({ gross: "", net: "", vat: "" });
}

function setCalculatorCopyValues(values) {
  dom.calculatorResults.querySelectorAll("[data-copy-calculator]").forEach((button) => {
    const value = values[button.dataset.copyCalculator] || "";
    button.dataset.copyValue = value;
    button.disabled = !value;
  });
}

function setCalculatorError(message) {
  dom.calculatorError.textContent = message;
}

async function handleCalculatorCopy(event) {
  const button = event.target.closest("[data-copy-calculator]");
  if (!button || button.disabled || !button.dataset.copyValue) return;

  try {
    await copyText(button.dataset.copyValue);
    showToast("Valor copiado.");
  } catch {
    showToast("No se pudo copiar el valor.");
  }
}

async function copyText(value) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return;
    } catch {
      // Some local file contexts block the async clipboard API.
    }
  }

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.append(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  textarea.remove();
  if (!copied) throw new Error("Copy command failed.");
}

function parseDecimalInput(value) {
  let text = String(value || "")
    .trim()
    .replace(/\s/g, "")
    .replace(/[^\d.,+-]/g, "");

  if (!text || !/\d/.test(text)) return null;

  const negative = text.startsWith("-");
  text = text.replace(/^[+-]/, "").replace(/[+-]/g, "");

  const normalized = normalizeDecimalText(text);
  if (!normalized) return null;

  const [integerPart, fractionPart = ""] = normalized.split(".");
  const digits = `${integerPart || "0"}${fractionPart}`.replace(/^0+(?=\d)/, "");
  return {
    value: BigInt(digits || "0") * (negative ? -1n : 1n),
    scale: fractionPart.length,
  };
}

function normalizeDecimalText(text) {
  const lastComma = text.lastIndexOf(",");
  const lastDot = text.lastIndexOf(".");

  if (lastComma >= 0 && lastDot >= 0) {
    return normalizeMixedSeparators(text, lastComma > lastDot ? "," : ".");
  }

  if (lastComma >= 0) return normalizeSingleSeparator(text, ",");
  if (lastDot >= 0) return normalizeSingleSeparator(text, ".");
  return text.replace(/\D/g, "");
}

function normalizeMixedSeparators(text, decimalSeparator) {
  const groupSeparator = decimalSeparator === "," ? "." : ",";
  const decimalIndex = text.lastIndexOf(decimalSeparator);
  const integerPart = text
    .slice(0, decimalIndex)
    .replaceAll(groupSeparator, "")
    .replaceAll(decimalSeparator, "")
    .replace(/\D/g, "");
  const fractionPart = text.slice(decimalIndex + 1).replace(/\D/g, "");

  if (!fractionPart) return integerPart || "0";
  return `${integerPart || "0"}.${fractionPart}`;
}

function normalizeSingleSeparator(text, separator) {
  const parts = text.split(separator);
  if (parts.length === 1) return text.replace(/\D/g, "");

  const allGroupsLookLikeThousands =
    parts[0].length > 0 && parts.slice(1).every((part) => part.length === 3);
  if (allGroupsLookLikeThousands) return parts.join("").replace(/\D/g, "");

  const fractionPart = parts.at(-1).replace(/\D/g, "");
  const integerPart = parts.slice(0, -1).join("").replace(/\D/g, "");

  if (!fractionPart) return integerPart || "0";
  return `${integerPart || "0"}.${fractionPart}`;
}

function formatCurrencyRational(numerator, denominator, decimals) {
  const scale = pow10BigInt(decimals);
  const rounded = divideAndRound(numerator * scale, denominator);
  return formatScaledCurrency(rounded, decimals);
}

function divideAndRound(numerator, denominator) {
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  return remainder * 2n >= denominator ? quotient + 1n : quotient;
}

function formatScaledCurrency(value, decimals) {
  const negative = value < 0n;
  let digits = (negative ? -value : value).toString();

  if (decimals > 0) {
    digits = digits.padStart(decimals + 1, "0");
    const integerPart = digits.slice(0, -decimals);
    const fractionPart = digits.slice(-decimals);
    return `${negative ? "-" : ""}$ ${formatThousands(integerPart)},${fractionPart}`;
  }

  return `${negative ? "-" : ""}$ ${formatThousands(digits)}`;
}

function formatThousands(value) {
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function formatRateLabel(value) {
  return Number(value).toFixed(2).replace(/\.?0+$/, "");
}

function pow10BigInt(exponent) {
  return 10n ** BigInt(exponent);
}

async function handleLogoUpload() {
  const [file] = dom.logoInput.files || [];
  if (!file) return;
  if (file.type !== "image/png") {
    dom.logoInput.value = "";
    showToast("El logo debe ser PNG con fondo transparente.");
    return;
  }
  try {
    const dataUrl = await readAsDataURL(file);
    updateSettings({ logoDataUrl: dataUrl, logoName: file.name });
    showToast("Logo guardado para esta sesión.");
  } catch {
    showToast("No se pudo cargar el logo.");
  }
}

function addFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;

  let accepted = 0;
  let rejected = 0;
  files.forEach((file) => {
    if (!isAcceptedImage(file)) {
      rejected += 1;
      return;
    }
    const url = URL.createObjectURL(file);
    state.objectUrls.add(url);
    state.files.push({
      id: createId(),
      file,
      url,
    });
    accepted += 1;
  });

  if (accepted) {
    renderFileList();
    showView("upload");
  }
  if (rejected) showToast(`${rejected} archivo(s) omitido(s) por formato no compatible.`);
}

function renderFileList() {
  dom.fileCount.textContent = `${state.files.length} ${state.files.length === 1 ? "imagen" : "imágenes"}`;
  dom.clearQueueButton.disabled = state.files.length === 0 || state.processing;
  dom.runButton.disabled = state.files.length === 0 || state.processing;

  if (!state.files.length) {
    dom.fileList.innerHTML = "";
    return;
  }

  dom.fileList.innerHTML = state.files
    .map(
      (item) => `
        <article class="file-card">
          <img class="file-thumb" src="${item.url}" alt="${escapeHtml(item.file.name)}" />
          <div class="file-meta">
            <strong title="${escapeHtml(item.file.name)}">${escapeHtml(item.file.name)}</strong>
            <span>${formatBytes(item.file.size)}</span>
          </div>
          <div class="file-actions">
            <button class="icon-button" type="button" aria-label="Ampliar ${escapeHtml(item.file.name)}" data-file-preview-id="${item.id}">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M4 10V4h6v2H7.4l3.9 3.9-1.4 1.4L6 7.4V10H4Zm10-6h6v6h-2V7.4l-3.9 3.9-1.4-1.4L16.6 6H14V4ZM7.4 18H10v2H4v-6h2v2.6l3.9-3.9 1.4 1.4L7.4 18Zm10.6-1.4V14h2v6h-6v-2h2.6l-3.9-3.9 1.4-1.4 3.9 3.9Z" />
              </svg>
            </button>
            <button class="icon-button" type="button" aria-label="Quitar ${escapeHtml(item.file.name)}" data-remove-id="${item.id}">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="m6.4 5 12.6 12.6-1.4 1.4L5 6.4 6.4 5Zm12.6 1.4L6.4 19 5 17.6 17.6 5 19 6.4Z" />
              </svg>
            </button>
          </div>
        </article>
      `,
    )
    .join("");

  dom.fileList.querySelectorAll("[data-remove-id]").forEach((button) => {
    button.addEventListener("click", () => removeFile(button.dataset.removeId));
  });
  dom.fileList.querySelectorAll("[data-file-preview-id]").forEach((button) => {
    button.addEventListener("click", () => {
      const item = state.files.find((fileItem) => fileItem.id === button.dataset.filePreviewId);
      if (item) openLightbox(item.url);
    });
  });
}

function removeFile(id) {
  const index = state.files.findIndex((item) => item.id === id);
  if (index === -1) return;
  const [item] = state.files.splice(index, 1);
  revokeObjectUrl(item.url);
  renderFileList();
}

async function processBatch() {
  if (!state.files.length || state.processing) return;
  if (state.settings.logoEnabled && !state.settings.logoDataUrl) {
    openSettings();
    showToast("Carga un logo PNG o desactiva el logo.");
    return;
  }

  state.processing = true;
  clearResultsOnly();
  showView("progress");
  updateProgress(0, state.files.length, "Preparando lote");
  renderFileList();

  const settingsSnapshot = { ...state.settings };
  let logoImage = null;
  try {
    logoImage =
      settingsSnapshot.logoEnabled && settingsSnapshot.logoDataUrl
        ? await loadImage(settingsSnapshot.logoDataUrl)
        : null;
  } catch (error) {
    console.error(error);
    state.processing = false;
    renderFileList();
    showView("upload");
    showToast("No se pudo preparar el logo.");
    return;
  }
  const failures = [];
  const usedNames = new Set();

  for (let index = 0; index < state.files.length; index += 1) {
    const item = state.files[index];
    updateProgress(index, state.files.length, item.file.name);
    await nextFrame();

    try {
      const result = await processFile(item.file, settingsSnapshot, logoImage, usedNames);
      state.results.push(result);
    } catch (error) {
      failures.push(item.file.name);
      console.error(error);
    }
    updateProgress(index + 1, state.files.length, item.file.name);
    await nextFrame();
  }

  state.processing = false;
  renderFileList();

  if (!state.results.length) {
    showView("upload");
    showToast("No se pudo procesar el lote.");
    return;
  }

  renderResults();
  showView("results");
  const done = `${state.results.length} de ${state.files.length}`;
  showToast(failures.length ? `${done} imágenes listas. ${failures.length} con error.` : `${done} imágenes listas.`);
}

async function processFile(file, settings, logoImage, usedNames) {
  const dataUrl = await readAsDataURL(file);
  const image = await loadImage(dataUrl);
  const canvas = await enhanceAndCompose(image, file, settings, logoImage);
  const blob = await canvasToBlob(canvas, "image/png", 0.96);
  const url = URL.createObjectURL(blob);
  state.objectUrls.add(url);
  const fileName = getUniqueName(`${sanitizeBaseName(file.name)}-mejorada.png`, usedNames);
  return {
    id: createId(),
    originalName: file.name,
    fileName,
    width: settings.width,
    height: settings.height,
    size: blob.size,
    blob,
    url,
    logoApplied: Boolean(settings.logoEnabled && settings.logoDataUrl),
    logoPosition: settings.logoPosition,
  };
}

async function enhanceAndCompose(image, file, settings, logoImage) {
  const width = settings.width;
  const height = settings.height;
  const rect = containRect(image.naturalWidth || image.width, image.naturalHeight || image.height, width, height);

  const productCanvas = createCanvas(width, height);
  const productCtx = productCanvas.getContext("2d", { willReadFrequently: true });
  productCtx.clearRect(0, 0, width, height);
  drawImageHighQuality(productCtx, image, rect.x, rect.y, rect.width, rect.height);

  if (settings.removeExternalMarks) {
    cleanupExternalMarks(productCanvas, rect);
  }

  const transparentProduct = hasTransparency(productCtx, rect);
  enhanceCanvas(productCanvas);

  const finalCanvas = createCanvas(width, height);
  const finalCtx = finalCanvas.getContext("2d");
  finalCtx.fillStyle = "#ffffff";
  finalCtx.fillRect(0, 0, width, height);

  if (logoImage && settings.logoPosition === "center" && transparentProduct) {
    drawLogo(finalCtx, logoImage, settings.logoPosition, width, height, true);
  }

  finalCtx.drawImage(productCanvas, 0, 0);

  if (logoImage && settings.logoPosition !== "center") {
    drawLogo(finalCtx, logoImage, settings.logoPosition, width, height, false);
  }

  if (logoImage && settings.logoPosition === "center" && !transparentProduct) {
    drawLogo(finalCtx, logoImage, settings.logoPosition, width, height, true);
  }

  return finalCanvas;
}

function drawImageHighQuality(ctx, image, dx, dy, targetWidth, targetHeight) {
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  let current = createCanvas(sourceWidth, sourceHeight);
  let currentCtx = current.getContext("2d");
  currentCtx.imageSmoothingEnabled = true;
  currentCtx.imageSmoothingQuality = "high";
  currentCtx.drawImage(image, 0, 0);

  while (current.width * 0.5 > targetWidth || current.height * 0.5 > targetHeight) {
    const nextWidth = Math.max(targetWidth, Math.round(current.width * 0.5));
    const nextHeight = Math.max(targetHeight, Math.round(current.height * 0.5));
    const next = createCanvas(nextWidth, nextHeight);
    const nextCtx = next.getContext("2d");
    nextCtx.imageSmoothingEnabled = true;
    nextCtx.imageSmoothingQuality = "high";
    nextCtx.drawImage(current, 0, 0, nextWidth, nextHeight);
    current = next;
  }

  while (current.width * 1.45 < targetWidth || current.height * 1.45 < targetHeight) {
    const nextWidth = Math.min(targetWidth, Math.round(current.width * 1.45));
    const nextHeight = Math.min(targetHeight, Math.round(current.height * 1.45));
    const next = createCanvas(nextWidth, nextHeight);
    const nextCtx = next.getContext("2d");
    nextCtx.imageSmoothingEnabled = true;
    nextCtx.imageSmoothingQuality = "high";
    nextCtx.drawImage(current, 0, 0, nextWidth, nextHeight);
    current = next;
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(current, dx, dy, targetWidth, targetHeight);
}

function enhanceCanvas(canvas) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const histogram = new Uint32Array(256);
  let count = 0;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 12) continue;
    const light = luminance(data[i], data[i + 1], data[i + 2]);
    histogram[light] += 1;
    count += 1;
  }

  if (!count) {
    ctx.putImageData(imageData, 0, 0);
    return;
  }

  const low = percentile(histogram, count, 0.01);
  const high = percentile(histogram, count, 0.992);
  const range = Math.max(42, high - low);
  const adjusted = new Uint8ClampedArray(data.length);

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha < 12) {
      adjusted[i] = data[i];
      adjusted[i + 1] = data[i + 1];
      adjusted[i + 2] = data[i + 2];
      adjusted[i + 3] = alpha;
      continue;
    }

    let red = ((data[i] - low) * 255) / range;
    let green = ((data[i + 1] - low) * 255) / range;
    let blue = ((data[i + 2] - low) * 255) / range;

    red = applyTone(red);
    green = applyTone(green);
    blue = applyTone(blue);

    const gray = red * 0.299 + green * 0.587 + blue * 0.114;
    const saturation = 1.08;
    adjusted[i] = clamp(gray + (red - gray) * saturation);
    adjusted[i + 1] = clamp(gray + (green - gray) * saturation);
    adjusted[i + 2] = clamp(gray + (blue - gray) * saturation);
    adjusted[i + 3] = alpha;
  }

  const denoised = smoothImage(adjusted, canvas.width, canvas.height, 0.14);
  const sharpened = sharpenImage(denoised, canvas.width, canvas.height, 0.48);
  imageData.data.set(sharpened);
  ctx.putImageData(imageData, 0, 0);
}

function applyTone(value) {
  const contrasted = (value - 128) * 1.08 + 132;
  const normalized = clamp(contrasted) / 255;
  return clamp(255 * Math.pow(normalized, 0.97));
}

function smoothImage(source, width, height, amount) {
  const output = new Uint8ClampedArray(source);
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const index = (y * width + x) * 4;
      if (source[index + 3] < 12) continue;

      for (let channel = 0; channel < 3; channel += 1) {
        const center = source[index + channel];
        const average =
          (center * 4 +
            source[index - 4 + channel] +
            source[index + 4 + channel] +
            source[index - width * 4 + channel] +
            source[index + width * 4 + channel]) /
          8;
        output[index + channel] = clamp(center * (1 - amount) + average * amount);
      }
    }
  }
  return output;
}

function sharpenImage(source, width, height, amount) {
  const output = new Uint8ClampedArray(source);
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const index = (y * width + x) * 4;
      if (source[index + 3] < 12) continue;

      for (let channel = 0; channel < 3; channel += 1) {
        const blur =
          (source[index + channel] * 4 +
            source[index - 4 + channel] +
            source[index + 4 + channel] +
            source[index - width * 4 + channel] +
            source[index + width * 4 + channel]) /
          8;
        output[index + channel] = clamp(source[index + channel] + (source[index + channel] - blur) * amount);
      }
    }
  }
  return output;
}

function cleanupExternalMarks(canvas, imageRect) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const width = canvas.width;
  const height = canvas.height;
  const totalPixels = width * height;
  const rect = clampRect(imageRect, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const background = estimateBackgroundColor(data, width, height, rect);
  const transparentBackground = background.a < 64;
  const threshold = transparentBackground ? 18 : 36;
  const mask = new Uint8Array(totalPixels);
  const labels = new Int32Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  const minArea = Math.max(14, Math.round(totalPixels * 0.000018));

  for (let y = rect.y; y < rect.y + rect.height; y += 1) {
    for (let x = rect.x; x < rect.x + rect.width; x += 1) {
      const pixel = y * width + x;
      const index = pixel * 4;
      const alpha = data[index + 3];
      if (transparentBackground) {
        if (alpha > 18) mask[pixel] = 1;
        continue;
      }

      if (alpha > 18 && colorDistance(data[index], data[index + 1], data[index + 2], background) > threshold) {
        mask[pixel] = 1;
      }
    }
  }

  const components = collectComponents(mask, labels, queue, width, height);
  if (!components.length) return;

  const main = chooseMainProductComponent(components, width, height, minArea);
  if (!main) return;

  const keep = markComponentsToKeep(components, main, width, height, minArea);
  const eraseMask = new Uint8Array(totalPixels);
  let changed = false;

  for (let y = rect.y; y < rect.y + rect.height; y += 1) {
    for (let x = rect.x; x < rect.x + rect.width; x += 1) {
      const pixel = y * width + x;
      const label = labels[pixel];
      if (!label || keep[label]) continue;

      const index = pixel * 4;
      eraseMask[pixel] = 1;
      fillWithBackground(data, index, background, transparentBackground);
      changed = true;
    }
  }

  if (changed) {
    cleanupMarkHalos(
      data,
      labels,
      keep,
      eraseMask,
      width,
      height,
      rect,
      background,
      transparentBackground,
      threshold,
    );
  }

  if (changed) ctx.putImageData(imageData, 0, 0);
}

function collectComponents(mask, labels, queue, width, height) {
  const components = [];
  let componentId = 0;

  for (let start = 0; start < mask.length; start += 1) {
    if (mask[start] !== 1 || labels[start]) continue;

    componentId += 1;
    let head = 0;
    let tail = 0;
    let count = 0;
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    let sumX = 0;
    let sumY = 0;

    queue[tail] = start;
    tail += 1;
    labels[start] = componentId;

    while (head < tail) {
      const pixel = queue[head];
      head += 1;
      const y = Math.floor(pixel / width);
      const x = pixel - y * width;

      count += 1;
      sumX += x;
      sumY += y;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);

      const left = pixel - 1;
      const right = pixel + 1;
      const top = pixel - width;
      const bottom = pixel + width;

      if (x > 0 && mask[left] === 1 && !labels[left]) {
        labels[left] = componentId;
        queue[tail] = left;
        tail += 1;
      }
      if (x < width - 1 && mask[right] === 1 && !labels[right]) {
        labels[right] = componentId;
        queue[tail] = right;
        tail += 1;
      }
      if (y > 0 && mask[top] === 1 && !labels[top]) {
        labels[top] = componentId;
        queue[tail] = top;
        tail += 1;
      }
      if (y < height - 1 && mask[bottom] === 1 && !labels[bottom]) {
        labels[bottom] = componentId;
        queue[tail] = bottom;
        tail += 1;
      }
    }

    components.push({
      id: componentId,
      count,
      minX,
      minY,
      maxX,
      maxY,
      centerX: sumX / count,
      centerY: sumY / count,
    });
  }

  return components;
}

function chooseMainProductComponent(components, width, height, minArea) {
  let best = null;
  let bestScore = -Infinity;
  const centerBox = {
    minX: width * 0.18,
    minY: height * 0.16,
    maxX: width * 0.82,
    maxY: height * 0.84,
  };

  components.forEach((component) => {
    if (component.count < minArea) return;

    const normalizedDistance = Math.hypot(
      (component.centerX - width / 2) / (width / 2),
      (component.centerY - height / 2) / (height / 2),
    );
    const centralWeight = Math.max(0.25, 1.7 - normalizedDistance);
    const centerOverlap = boundsIntersect(component, centerBox) ? 1.8 : 1;
    const edgePenalty = touchesCanvasEdge(component, width, height) ? 0.35 : 1;
    const score = component.count * centralWeight * centerOverlap * edgePenalty;

    if (score > bestScore) {
      bestScore = score;
      best = component;
    }
  });

  return best;
}

function markComponentsToKeep(components, main, width, height, minArea) {
  const keep = new Uint8Array(components.length + 1);
  const base = Math.min(width, height);
  keep[main.id] = 1;

  for (let pass = 0; pass < 4; pass += 1) {
    const productBounds = unionKeptBounds(components, keep, width, height);
    const tightProductArea = expandBounds(productBounds, Math.round(base * 0.09), width, height);
    const looseProductArea = expandBounds(productBounds, Math.round(base * 0.17), width, height);
    let changed = false;

    components.forEach((component) => {
      if (keep[component.id]) return;
      if (isLikelyExternalMark(component, main, productBounds, width, height)) return;

      const nearProduct = boundsIntersect(component, tightProductArea) && component.count >= Math.max(4, minArea * 0.5);
      const sizeableProductPart =
        boundsIntersect(component, looseProductArea) && component.count >= Math.max(minArea * 3, main.count * 0.012);

      if (nearProduct || sizeableProductPart) {
        keep[component.id] = 1;
        changed = true;
      }
    });

    if (!changed) {
      break;
    }
  }

  return keep;
}

function isLikelyExternalMark(component, main, productBounds, width, height) {
  const base = Math.min(width, height);
  const componentWidth = component.maxX - component.minX + 1;
  const componentHeight = component.maxY - component.minY + 1;
  const boxArea = Math.max(1, componentWidth * componentHeight);
  const density = component.count / boxArea;
  const farFromProduct = !boundsIntersect(component, expandBounds(productBounds, Math.round(base * 0.055), width, height));
  const tinyComparedWithProduct = component.count < main.count * 0.028;
  const wideAndFlat = componentWidth > base * 0.08 && componentHeight < base * 0.075;
  const tallAndThin = componentHeight > base * 0.08 && componentWidth < base * 0.045;
  const textLike = density < 0.58 && (wideAndFlat || tallAndThin || tinyComparedWithProduct);

  return farFromProduct && (textLike || tinyComparedWithProduct);
}

function unionKeptBounds(components, keep, width, height) {
  const bounds = {
    minX: width,
    minY: height,
    maxX: 0,
    maxY: 0,
  };

  components.forEach((component) => {
    if (!keep[component.id]) return;
    bounds.minX = Math.min(bounds.minX, component.minX);
    bounds.minY = Math.min(bounds.minY, component.minY);
    bounds.maxX = Math.max(bounds.maxX, component.maxX);
    bounds.maxY = Math.max(bounds.maxY, component.maxY);
  });

  if (bounds.minX > bounds.maxX || bounds.minY > bounds.maxY) {
    return { minX: 0, minY: 0, maxX: width - 1, maxY: height - 1 };
  }

  return bounds;
}

function cleanupMarkHalos(data, labels, keep, eraseMask, width, height, rect, background, transparentBackground, threshold) {
  const seedMask = eraseMask.slice();
  const haloThreshold = transparentBackground ? 42 : threshold * 1.85;

  for (let y = rect.y; y < rect.y + rect.height; y += 1) {
    for (let x = rect.x; x < rect.x + rect.width; x += 1) {
      const pixel = y * width + x;
      const label = labels[pixel];
      if (eraseMask[pixel] || (label && keep[label])) continue;
      if (!hasRemovedNeighbor(seedMask, width, height, x, y, 2)) continue;

      const index = pixel * 4;
      const alpha = data[index + 3];
      const nearBackground = transparentBackground
        ? alpha < 112
        : colorDistance(data[index], data[index + 1], data[index + 2], background) <= haloThreshold;

      if (!nearBackground) continue;
      eraseMask[pixel] = 1;
      fillWithBackground(data, index, background, transparentBackground);
    }
  }
}

function hasRemovedNeighbor(eraseMask, width, height, x, y, radius) {
  for (let offsetY = -radius; offsetY <= radius; offsetY += 1) {
    const nextY = y + offsetY;
    if (nextY < 0 || nextY >= height) continue;
    for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
      if (!offsetX && !offsetY) continue;
      const nextX = x + offsetX;
      if (nextX < 0 || nextX >= width) continue;
      if (eraseMask[nextY * width + nextX]) return true;
    }
  }
  return false;
}

function fillWithBackground(data, index, background, transparentBackground) {
  if (transparentBackground) {
    data[index] = 0;
    data[index + 1] = 0;
    data[index + 2] = 0;
    data[index + 3] = 0;
    return;
  }

  data[index] = background.r;
  data[index + 1] = background.g;
  data[index + 2] = background.b;
  data[index + 3] = 255;
}

function estimateBackgroundColor(data, width, height, rect) {
  const samples = [];
  const step = Math.max(1, Math.round(Math.min(rect.width, rect.height) / 56));
  const edge = Math.max(1, Math.round(Math.min(rect.width, rect.height) * 0.035));
  const xEnd = rect.x + rect.width - 1;
  const yEnd = rect.y + rect.height - 1;

  for (let x = rect.x; x <= xEnd; x += step) {
    for (let offset = 0; offset < edge; offset += 1) {
      pushColorSample(samples, data, width, x, rect.y + offset);
      pushColorSample(samples, data, width, x, yEnd - offset);
    }
  }

  for (let y = rect.y; y <= yEnd; y += step) {
    for (let offset = 0; offset < edge; offset += 1) {
      pushColorSample(samples, data, width, rect.x + offset, y);
      pushColorSample(samples, data, width, xEnd - offset, y);
    }
  }

  if (!samples.length) return { r: 255, g: 255, b: 255, a: 255 };

  return {
    r: medianChannel(samples, 0),
    g: medianChannel(samples, 1),
    b: medianChannel(samples, 2),
    a: medianChannel(samples, 3),
  };
}

function pushColorSample(samples, data, width, x, y) {
  const index = (y * width + x) * 4;
  samples.push([data[index], data[index + 1], data[index + 2], data[index + 3]]);
}

function medianChannel(samples, channel) {
  const values = samples.map((sample) => sample[channel]).sort((a, b) => a - b);
  return values[Math.floor(values.length / 2)];
}

function colorDistance(red, green, blue, background) {
  const redDelta = red - background.r;
  const greenDelta = green - background.g;
  const blueDelta = blue - background.b;
  return Math.sqrt(redDelta * redDelta * 0.5 + greenDelta * greenDelta * 0.8 + blueDelta * blueDelta * 0.35);
}

function expandBounds(bounds, padding, width, height) {
  return {
    minX: Math.max(0, bounds.minX - padding),
    minY: Math.max(0, bounds.minY - padding),
    maxX: Math.min(width - 1, bounds.maxX + padding),
    maxY: Math.min(height - 1, bounds.maxY + padding),
  };
}

function boundsIntersect(first, second) {
  return first.minX <= second.maxX && first.maxX >= second.minX && first.minY <= second.maxY && first.maxY >= second.minY;
}

function touchesCanvasEdge(bounds, width, height) {
  const margin = Math.max(2, Math.round(Math.min(width, height) * 0.015));
  return bounds.minX <= margin || bounds.minY <= margin || bounds.maxX >= width - margin || bounds.maxY >= height - margin;
}

function clampRect(rect, width, height) {
  const x = Math.max(0, Math.floor(rect.x));
  const y = Math.max(0, Math.floor(rect.y));
  const right = Math.min(width, Math.ceil(rect.x + rect.width));
  const bottom = Math.min(height, Math.ceil(rect.y + rect.height));
  return {
    x,
    y,
    width: Math.max(1, right - x),
    height: Math.max(1, bottom - y),
  };
}

function drawLogo(ctx, logoImage, position, width, height, watermark) {
  const base = Math.min(width, height);
  const maxWidth = watermark ? width * 0.58 : base * 0.2;
  const maxHeight = watermark ? height * 0.58 : base * 0.2;
  const scale = Math.min(maxWidth / logoImage.width, maxHeight / logoImage.height, 1.9);
  const logoWidth = Math.max(1, Math.round(logoImage.width * scale));
  const logoHeight = Math.max(1, Math.round(logoImage.height * scale));
  const margin = Math.max(18, Math.round(base * 0.045));
  let x = margin;
  let y = margin;

  if (position === "top-right") x = width - logoWidth - margin;
  if (position === "bottom-left") y = height - logoHeight - margin;
  if (position === "bottom-right") {
    x = width - logoWidth - margin;
    y = height - logoHeight - margin;
  }
  if (position === "center") {
    x = (width - logoWidth) / 2;
    y = (height - logoHeight) / 2;
  }

  ctx.save();
  ctx.globalAlpha = watermark ? 0.1 : 0.9;
  ctx.filter = watermark ? `blur(${Math.max(4, Math.round(base * 0.006))}px)` : "none";
  ctx.drawImage(logoImage, x, y, logoWidth, logoHeight);
  ctx.restore();
}

function hasTransparency(ctx, rect) {
  const x = Math.max(0, Math.floor(rect.x));
  const y = Math.max(0, Math.floor(rect.y));
  const width = Math.max(1, Math.min(ctx.canvas.width - x, Math.ceil(rect.width)));
  const height = Math.max(1, Math.min(ctx.canvas.height - y, Math.ceil(rect.height)));
  const imageData = ctx.getImageData(x, y, width, height).data;
  const step = Math.max(4, Math.floor(imageData.length / 24000) * 4);
  for (let i = 3; i < imageData.length; i += step) {
    if (imageData[i] < 245) return true;
  }
  return false;
}

function containRect(sourceWidth, sourceHeight, targetWidth, targetHeight) {
  const scale = Math.min(targetWidth / sourceWidth, targetHeight / sourceHeight);
  const width = Math.round(sourceWidth * scale);
  const height = Math.round(sourceHeight * scale);
  return {
    x: Math.round((targetWidth - width) / 2),
    y: Math.round((targetHeight - height) / 2),
    width,
    height,
  };
}

function renderResults() {
  dom.resultSummary.textContent = `${state.results.length} ${
    state.results.length === 1 ? "imagen procesada" : "imágenes procesadas"
  }`;
  dom.gallery.innerHTML = state.results
    .map(
      (result) => `
        <article class="result-card">
          <div class="result-media">
            <button class="result-preview" type="button" data-preview-id="${result.id}" aria-label="Ampliar ${escapeHtml(result.fileName)}">
              <img src="${result.url}" alt="${escapeHtml(result.fileName)}" />
              <span class="preview-zoom-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" focusable="false">
                  <path d="M4 10V4h6v2H7.4l3.9 3.9-1.4 1.4L6 7.4V10H4Zm10-6h6v6h-2V7.4l-3.9 3.9-1.4-1.4L16.6 6H14V4ZM7.4 18H10v2H4v-6h2v2.6l3.9-3.9 1.4 1.4L7.4 18Zm10.6-1.4V14h2v6h-6v-2h2.6l-3.9-3.9 1.4-1.4 3.9 3.9Z" />
                </svg>
              </span>
            </button>
            <button class="icon-button result-edit-button" type="button" data-edit-id="${result.id}" aria-label="Editar ${escapeHtml(result.fileName)}">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M4 17.3V21h3.7L18.6 10.1l-3.7-3.7L4 17.3Zm16.7-9.9a1 1 0 0 0 0-1.4l-2.7-2.7a1 1 0 0 0-1.4 0l-1.4 1.4 3.7 3.7 1.8-1Z" />
              </svg>
            </button>
          </div>
          <div class="result-footer">
            <div class="result-meta">
              <strong title="${escapeHtml(result.fileName)}">${escapeHtml(result.fileName)}</strong>
              <span>${result.width} x ${result.height}px · ${formatBytes(result.size)}</span>
            </div>
            <button class="icon-button" type="button" data-download-id="${result.id}" aria-label="Descargar ${escapeHtml(result.fileName)}">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M11 4h2v8h3l-4 4-4-4h3V4ZM5 18h14v2H5v-2Z" />
              </svg>
            </button>
          </div>
        </article>
      `,
    )
    .join("");
}

async function openEditor(result) {
  closeLightbox();
  state.editor.resultId = result.id;
  state.editor.mask = new Uint8Array(result.width * result.height);
  state.editor.isDrawing = false;
  state.editor.lastPoint = null;
  state.editor.hasSelection = false;
  state.editor.brushSize = Number(dom.brushSize.value) || 32;

  dom.editorFileName.textContent = result.fileName;
  dom.editorImageCanvas.width = result.width;
  dom.editorImageCanvas.height = result.height;
  dom.editorMaskCanvas.width = result.width;
  dom.editorMaskCanvas.height = result.height;

  try {
    const image = await loadImage(result.url);
    const ctx = dom.editorImageCanvas.getContext("2d");
    ctx.clearRect(0, 0, result.width, result.height);
    ctx.drawImage(image, 0, 0, result.width, result.height);
    clearEditorSelection();
    updateWhiteBackgroundButton();
    dom.editorModal.classList.remove("hidden");
    dom.editorModal.setAttribute("aria-hidden", "false");
  } catch (error) {
    console.error(error);
    showToast("No se pudo abrir el editor.");
  }
}

function closeEditor() {
  if (!dom.confirmScrim.classList.contains("hidden")) return;
  state.editor.resultId = "";
  state.editor.mask = null;
  state.editor.isDrawing = false;
  state.editor.lastPoint = null;
  state.editor.hasSelection = false;
  dom.editorModal.classList.add("hidden");
  dom.editorModal.setAttribute("aria-hidden", "true");
  hideWhiteBackgroundButton();
  clearCanvas(dom.editorImageCanvas);
  clearCanvas(dom.editorMaskCanvas);
}

function startEditorSelection(event) {
  if (!state.editor.mask) return;
  event.preventDefault();
  state.editor.isDrawing = true;
  const point = getEditorCanvasPoint(event);
  state.editor.lastPoint = point;
  dom.editorMaskCanvas.setPointerCapture?.(event.pointerId);
  drawEditorSelection(point, point);
}

function moveEditorSelection(event) {
  if (!state.editor.isDrawing || !state.editor.mask) return;
  event.preventDefault();
  const point = getEditorCanvasPoint(event);
  drawEditorSelection(state.editor.lastPoint || point, point);
  state.editor.lastPoint = point;
}

function finishEditorSelection(event) {
  if (!state.editor.isDrawing) return;
  state.editor.isDrawing = false;
  state.editor.lastPoint = null;
  try {
    dom.editorMaskCanvas.releasePointerCapture?.(event.pointerId);
  } catch {
    // Some browsers release pointer capture automatically when the pointer leaves the canvas.
  }
}

function getEditorCanvasPoint(event) {
  const rect = dom.editorMaskCanvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * dom.editorMaskCanvas.width;
  const y = ((event.clientY - rect.top) / rect.height) * dom.editorMaskCanvas.height;
  return {
    x: Math.max(0, Math.min(dom.editorMaskCanvas.width - 1, x)),
    y: Math.max(0, Math.min(dom.editorMaskCanvas.height - 1, y)),
  };
}

function drawEditorSelection(from, to) {
  const radius = state.editor.brushSize;
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.ceil(distance / Math.max(1, radius * 0.35)));

  for (let step = 0; step <= steps; step += 1) {
    const ratio = step / steps;
    const x = from.x + (to.x - from.x) * ratio;
    const y = from.y + (to.y - from.y) * ratio;
    markEditorSelectionCircle(x, y, radius);
  }

  const ctx = dom.editorMaskCanvas.getContext("2d");
  ctx.save();
  ctx.strokeStyle = "rgba(194, 65, 12, 0.42)";
  ctx.fillStyle = "rgba(194, 65, 12, 0.42)";
  ctx.lineWidth = radius * 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(to.x, to.y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function markEditorSelectionCircle(centerX, centerY, radius) {
  const width = dom.editorMaskCanvas.width;
  const height = dom.editorMaskCanvas.height;
  const mask = state.editor.mask;
  const radiusSquared = radius * radius;
  const minX = Math.max(0, Math.floor(centerX - radius));
  const maxX = Math.min(width - 1, Math.ceil(centerX + radius));
  const minY = Math.max(0, Math.floor(centerY - radius));
  const maxY = Math.min(height - 1, Math.ceil(centerY + radius));

  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const dx = x - centerX;
      const dy = y - centerY;
      if (dx * dx + dy * dy <= radiusSquared) {
        mask[y * width + x] = 1;
      }
    }
  }

  state.editor.hasSelection = true;
}

function clearEditorSelection() {
  if (state.editor.mask) state.editor.mask.fill(0);
  state.editor.hasSelection = false;
  clearCanvas(dom.editorMaskCanvas);
}

async function eraseEditorSelection() {
  if (!state.editor.mask || !state.editor.hasSelection) {
    showToast("Selecciona una zona para eliminar.");
    return;
  }

  const confirmed = await requestEraseConfirmation();
  if (!confirmed) return;

  dom.eraseSelectionButton.disabled = true;
  try {
    applyEditorErase();
    await saveEditorResult();
    clearEditorSelection();
    showToast("Cambios guardados en el lote.");
  } catch (error) {
    console.error(error);
    showToast("No se pudo guardar la edición.");
  } finally {
    dom.eraseSelectionButton.disabled = false;
  }
}

async function removeEditorBackground() {
  dom.removeBackgroundButton.disabled = true;
  try {
    const changed = applyEditorBackgroundRemoval();
    if (!changed) {
      showToast("No se pudo detectar un fondo para eliminar.");
      return;
    }

    await saveEditorResult();
    clearEditorSelection();
    showWhiteBackgroundButton();
    showToast("Fondo eliminado y guardado en el lote.");
  } catch (error) {
    console.error(error);
    showToast("No se pudo eliminar el fondo.");
  } finally {
    dom.removeBackgroundButton.disabled = false;
  }
}

async function addEditorWhiteBackground() {
  dom.addWhiteBackgroundButton.disabled = true;
  try {
    const changed = applyEditorWhiteBackground();
    if (!changed) {
      showToast("La imagen ya tiene fondo sólido.");
      return;
    }

    await saveEditorResult();
    hideWhiteBackgroundButton();
    showToast("Fondo blanco aplicado y guardado en el lote.");
  } catch (error) {
    console.error(error);
    showToast("No se pudo aplicar el fondo blanco.");
  } finally {
    dom.addWhiteBackgroundButton.disabled = false;
  }
}

function applyEditorWhiteBackground() {
  if (!canvasHasTransparency(dom.editorImageCanvas)) return false;
  const ctx = dom.editorImageCanvas.getContext("2d");
  ctx.save();
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, dom.editorImageCanvas.width, dom.editorImageCanvas.height);
  ctx.restore();
  return true;
}

function updateWhiteBackgroundButton() {
  if (canvasHasTransparency(dom.editorImageCanvas)) {
    showWhiteBackgroundButton();
    return;
  }
  hideWhiteBackgroundButton();
}

function showWhiteBackgroundButton() {
  dom.addWhiteBackgroundButton.classList.remove("hidden");
}

function hideWhiteBackgroundButton() {
  dom.addWhiteBackgroundButton.classList.add("hidden");
}

function canvasHasTransparency(canvas) {
  if (!canvas.width || !canvas.height) return false;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let index = 3; index < data.length; index += 4) {
    if (data[index] < 250) return true;
  }
  return false;
}

function applyEditorErase() {
  const canvas = dom.editorImageCanvas;
  const width = canvas.width;
  const height = canvas.height;
  const mask = state.editor.mask;
  const bounds = getMaskBounds(mask, width, height);
  if (!bounds) return;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const fill = estimateSelectionFillColor(data, mask, width, height, bounds);

  for (let pixel = 0; pixel < mask.length; pixel += 1) {
    if (!mask[pixel]) continue;
    const index = pixel * 4;
    data[index] = fill.r;
    data[index + 1] = fill.g;
    data[index + 2] = fill.b;
    data[index + 3] = fill.a;
  }

  softenErasedEdges(data, mask, width, height, fill, bounds);
  ctx.putImageData(imageData, 0, 0);
}

function applyEditorBackgroundRemoval() {
  const canvas = dom.editorImageCanvas;
  const width = canvas.width;
  const height = canvas.height;
  const totalPixels = width * height;
  const rect = { x: 0, y: 0, width, height };
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const background = estimateBackgroundColor(data, width, height, rect);
  const transparentBackground = background.a < 64;
  const mask = new Uint8Array(totalPixels);
  const labels = new Int32Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  const minArea = Math.max(16, Math.round(totalPixels * 0.00002));
  const backgroundLum = luminance(background.r, background.g, background.b);
  const backgroundSat = saturation(background.r, background.g, background.b);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const pixel = y * width + x;
      const index = pixel * 4;
      const alpha = data[index + 3];
      if (alpha <= 18) continue;

      if (transparentBackground || isPotentialProductPixel(data, width, height, x, y, background, backgroundLum, backgroundSat)) {
        mask[pixel] = 1;
      }
    }
  }

  const components = collectComponents(mask, labels, queue, width, height);
  const main = chooseBackgroundRemovalMainComponent(components, width, height, minArea);
  if (!main) return false;

  const keep = markBackgroundRemovalComponentsToKeep(components, main, width, height, minArea);
  const productMask = createProductProtectionMask(labels, keep, width, height);
  protectConfiguredLogo(productMask, width, height);
  const keptPixels = countMaskPixels(productMask);
  const keptRatio = keptPixels / totalPixels;
  if (keptRatio < 0.035 || keptRatio > 0.94) return false;
  const shadowMask = createNaturalShadowMask(data, productMask, width, height, background);

  let changed = false;

  for (let pixel = 0; pixel < totalPixels; pixel += 1) {
    if (productMask[pixel]) continue;
    const index = pixel * 4;
    if (shadowMask[pixel]) {
      data[index + 3] = Math.min(data[index + 3], 115);
      changed = true;
      continue;
    }
    data[index] = 0;
    data[index + 1] = 0;
    data[index + 2] = 0;
    data[index + 3] = 0;
    changed = true;
  }

  if (!changed) return false;
  softenProductMaskEdges(data, productMask, width, height);
  ctx.putImageData(imageData, 0, 0);
  return true;
}

function isPotentialProductPixel(data, width, height, x, y, background, backgroundLum, backgroundSat) {
  const pixel = y * width + x;
  const index = pixel * 4;
  const red = data[index];
  const green = data[index + 1];
  const blue = data[index + 2];
  const light = luminance(red, green, blue);
  const sat = saturation(red, green, blue);
  const distance = colorDistance(red, green, blue, background);
  const lightDelta = Math.abs(light - backgroundLum);
  const saturatedDetail = sat > Math.max(0.12, backgroundSat + 0.08);
  const darkOrBrightDetail = lightDelta > 18 && distance > 14;
  const colorDetail = distance > 30;
  const edgeDetail = edgeStrength(data, width, height, x, y) > 24;

  return colorDetail || darkOrBrightDetail || saturatedDetail || edgeDetail;
}

function saturation(red, green, blue) {
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  if (!max) return 0;
  return (max - min) / max;
}

function edgeStrength(data, width, height, x, y) {
  if (x <= 0 || y <= 0 || x >= width - 1 || y >= height - 1) return 0;
  const left = ((y * width + x - 1) * 4);
  const right = ((y * width + x + 1) * 4);
  const top = (((y - 1) * width + x) * 4);
  const bottom = (((y + 1) * width + x) * 4);
  const horizontal = Math.abs(luminance(data[left], data[left + 1], data[left + 2]) - luminance(data[right], data[right + 1], data[right + 2]));
  const vertical = Math.abs(luminance(data[top], data[top + 1], data[top + 2]) - luminance(data[bottom], data[bottom + 1], data[bottom + 2]));
  return horizontal + vertical;
}

function createProductProtectionMask(labels, keep, width, height) {
  const base = Math.min(width, height);
  const seed = new Uint8Array(width * height);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let pixel = 0; pixel < labels.length; pixel += 1) {
    if (!labels[pixel] || !keep[labels[pixel]]) continue;
    const y = Math.floor(pixel / width);
    const x = pixel - y * width;
    seed[pixel] = 1;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }

  const dilated = dilateMask(seed, width, height, Math.max(6, Math.round(base * 0.024)));
  const filled = fillMaskHoles(dilated, width, height);
  const coverage = countMaskPixels(filled) / Math.max(1, width * height);

  if (maxX >= minX && maxY >= minY && coverage < 0.32) {
    addProductEnvelope(filled, width, height, {
      minX,
      minY,
      maxX,
      maxY,
    }, Math.max(10, Math.round(base * 0.065)));
  }

  return filled;
}

function createNaturalShadowMask(data, productMask, width, height, background) {
  const base = Math.min(width, height);
  const shadowMask = new Uint8Array(width * height);
  const productBounds = getMaskBounds(productMask, width, height);
  if (!productBounds) return shadowMask;

  const softZone = dilateMask(productMask, width, height, Math.max(10, Math.round(base * 0.045)));
  const backgroundLum = luminance(background.r, background.g, background.b);
  const verticalLimit = Math.min(height - 1, productBounds.maxY + Math.round(base * 0.13));

  for (let y = Math.max(0, productBounds.minY - Math.round(base * 0.025)); y <= verticalLimit; y += 1) {
    for (let x = Math.max(0, productBounds.minX - Math.round(base * 0.08)); x <= Math.min(width - 1, productBounds.maxX + Math.round(base * 0.08)); x += 1) {
      const pixel = y * width + x;
      if (productMask[pixel] || !softZone[pixel]) continue;
      const index = pixel * 4;
      const alpha = data[index + 3];
      if (alpha <= 18) continue;

      const red = data[index];
      const green = data[index + 1];
      const blue = data[index + 2];
      const light = luminance(red, green, blue);
      const sat = saturation(red, green, blue);
      const darkerThanBackground = backgroundLum - light > 10;
      const softAndNeutral = sat < 0.22 && colorDistance(red, green, blue, background) < 62;
      const lowTexture = edgeStrength(data, width, height, x, y) < 28;

      if (darkerThanBackground && softAndNeutral && lowTexture) {
        shadowMask[pixel] = 1;
      }
    }
  }

  return shadowMask;
}

function protectConfiguredLogo(mask, width, height) {
  const result = state.results.find((item) => item.id === state.editor.resultId);
  const logoApplied = result ? result.logoApplied : state.settings.logoEnabled && state.settings.logoDataUrl;
  if (!logoApplied) return;
  const position = result?.logoPosition || state.settings.logoPosition;
  if (position === "center") return;

  const base = Math.min(width, height);
  const margin = Math.max(18, Math.round(base * 0.045));
  const size = Math.round(base * 0.24);
  let minX = margin;
  let minY = margin;

  if (position === "top-right" || position === "bottom-right") minX = width - size - margin;
  if (position === "bottom-left" || position === "bottom-right") minY = height - size - margin;

  const maxX = Math.min(width - 1, minX + size);
  const maxY = Math.min(height - 1, minY + size);

  for (let y = Math.max(0, minY); y <= maxY; y += 1) {
    for (let x = Math.max(0, minX); x <= maxX; x += 1) {
      mask[y * width + x] = 1;
    }
  }
}

function addProductEnvelope(mask, width, height, bounds, padding) {
  const minX = Math.max(0, bounds.minX - padding);
  const minY = Math.max(0, bounds.minY - padding);
  const maxX = Math.min(width - 1, bounds.maxX + padding);
  const maxY = Math.min(height - 1, bounds.maxY + padding);

  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      mask[y * width + x] = 1;
    }
  }
}

function dilateMask(mask, width, height, radius) {
  const output = new Uint8Array(mask.length);
  const radiusSquared = radius * radius;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const pixel = y * width + x;
      if (!mask[pixel]) continue;

      const minX = Math.max(0, x - radius);
      const maxX = Math.min(width - 1, x + radius);
      const minY = Math.max(0, y - radius);
      const maxY = Math.min(height - 1, y + radius);

      for (let nextY = minY; nextY <= maxY; nextY += 1) {
        for (let nextX = minX; nextX <= maxX; nextX += 1) {
          const dx = nextX - x;
          const dy = nextY - y;
          if (dx * dx + dy * dy <= radiusSquared) {
            output[nextY * width + nextX] = 1;
          }
        }
      }
    }
  }

  return output;
}

function fillMaskHoles(mask, width, height) {
  const outside = new Uint8Array(mask.length);
  const queue = new Int32Array(mask.length);
  let head = 0;
  let tail = 0;

  for (let x = 0; x < width; x += 1) {
    tail = enqueueOutside(mask, outside, queue, tail, x);
    tail = enqueueOutside(mask, outside, queue, tail, (height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    tail = enqueueOutside(mask, outside, queue, tail, y * width);
    tail = enqueueOutside(mask, outside, queue, tail, y * width + width - 1);
  }

  while (head < tail) {
    const pixel = queue[head];
    head += 1;
    const y = Math.floor(pixel / width);
    const x = pixel - y * width;
    const neighbors = [pixel - 1, pixel + 1, pixel - width, pixel + width];

    if (x > 0) tail = enqueueOutside(mask, outside, queue, tail, neighbors[0]);
    if (x < width - 1) tail = enqueueOutside(mask, outside, queue, tail, neighbors[1]);
    if (y > 0) tail = enqueueOutside(mask, outside, queue, tail, neighbors[2]);
    if (y < height - 1) tail = enqueueOutside(mask, outside, queue, tail, neighbors[3]);
  }

  const filled = new Uint8Array(mask.length);
  for (let pixel = 0; pixel < mask.length; pixel += 1) {
    filled[pixel] = mask[pixel] || !outside[pixel] ? 1 : 0;
  }
  return filled;
}

function enqueueOutside(mask, outside, queue, tail, pixel) {
  if (mask[pixel] || outside[pixel]) return tail;
  outside[pixel] = 1;
  queue[tail] = pixel;
  return tail + 1;
}

function countMaskPixels(mask) {
  let count = 0;
  for (let i = 0; i < mask.length; i += 1) {
    if (mask[i]) count += 1;
  }
  return count;
}

function chooseBackgroundRemovalMainComponent(components, width, height, minArea) {
  let best = null;
  let bestScore = -Infinity;
  const centerBox = {
    minX: width * 0.12,
    minY: height * 0.1,
    maxX: width * 0.88,
    maxY: height * 0.9,
  };

  components.forEach((component) => {
    if (component.count < minArea) return;
    if (touchesCanvasEdge(component, width, height)) return;
    if (!boundsIntersect(component, centerBox)) return;

    const normalizedDistance = Math.hypot(
      (component.centerX - width / 2) / (width / 2),
      (component.centerY - height / 2) / (height / 2),
    );
    const componentWidth = component.maxX - component.minX + 1;
    const componentHeight = component.maxY - component.minY + 1;
    const shapeBalance = Math.min(componentWidth, componentHeight) / Math.max(componentWidth, componentHeight);
    const score = component.count * Math.max(0.35, 1.6 - normalizedDistance) * Math.max(0.45, shapeBalance);

    if (score > bestScore) {
      bestScore = score;
      best = component;
    }
  });

  return best || chooseMainProductComponent(components, width, height, minArea);
}

function markBackgroundRemovalComponentsToKeep(components, main, width, height, minArea) {
  const keep = new Uint8Array(components.length + 1);
  const base = Math.min(width, height);
  const focusPadding = Math.round(base * 0.12);
  const loosePadding = Math.round(base * 0.2);
  const focusBounds = expandBounds(main, focusPadding, width, height);
  const looseBounds = expandBounds(main, loosePadding, width, height);
  keep[main.id] = 1;

  for (let pass = 0; pass < 3; pass += 1) {
    const productBounds = unionKeptBounds(components, keep, width, height);
    const productNearBounds = expandBounds(productBounds, Math.round(base * 0.07), width, height);
    let changed = false;

    components.forEach((component) => {
      if (keep[component.id]) return;
      if (touchesCanvasEdge(component, width, height)) return;
      if (isBackgroundRemovalReject(component, main, productBounds, width, height)) return;

      const smallProductDetail =
        boundsIntersect(component, focusBounds) &&
        component.count >= Math.max(5, minArea * 0.45) &&
        componentDistanceToBounds(component, productBounds) <= base * 0.12;
      const closeProductPart =
        boundsIntersect(component, productNearBounds) &&
        component.count >= Math.max(8, minArea) &&
        component.count <= main.count * 0.45;
      const sizeableInsideProduct =
        boundsIntersect(component, looseBounds) &&
        component.count >= Math.max(minArea * 4, main.count * 0.018) &&
        componentDistanceToBounds(component, productBounds) <= base * 0.18;
      const fineAttachedDetail =
        boundsIntersect(component, looseBounds) &&
        component.count >= Math.max(3, minArea * 0.28) &&
        componentDistanceToBounds(component, productBounds) <= base * 0.075;

      if (smallProductDetail || closeProductPart || sizeableInsideProduct || fineAttachedDetail) {
        keep[component.id] = 1;
        changed = true;
      }
    });

    if (!changed) break;
  }

  return keep;
}

function isBackgroundRemovalReject(component, main, productBounds, width, height) {
  const base = Math.min(width, height);
  const componentWidth = component.maxX - component.minX + 1;
  const componentHeight = component.maxY - component.minY + 1;
  const boxArea = Math.max(1, componentWidth * componentHeight);
  const density = component.count / boxArea;
  const farFromProduct = componentDistanceToBounds(component, productBounds) > base * 0.2;
  const tooLargeForDetail = component.count > main.count * 0.52 && component.id !== main.id;
  const backgroundStrip =
    (componentHeight > base * 0.34 && componentWidth < base * 0.22) ||
    (componentWidth > base * 0.34 && componentHeight < base * 0.22);
  const sparseTexture = density < 0.52 && component.count > main.count * 0.04;

  return farFromProduct || tooLargeForDetail || backgroundStrip || sparseTexture;
}

function componentDistanceToBounds(component, bounds) {
  const dx = Math.max(bounds.minX - component.maxX, component.minX - bounds.maxX, 0);
  const dy = Math.max(bounds.minY - component.maxY, component.minY - bounds.maxY, 0);
  return Math.hypot(dx, dy);
}

function growKeepMask(mask, labels, keep, width, height, radius) {
  const keepPixels = [];
  for (let pixel = 0; pixel < labels.length; pixel += 1) {
    if (labels[pixel] && keep[labels[pixel]]) keepPixels.push(pixel);
  }

  keepPixels.forEach((pixel) => {
    const y = Math.floor(pixel / width);
    const x = pixel - y * width;
    for (let offsetY = -radius; offsetY <= radius; offsetY += 1) {
      const nextY = y + offsetY;
      if (nextY < 0 || nextY >= height) continue;
      for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
        const nextX = x + offsetX;
        if (nextX < 0 || nextX >= width) continue;
        const nextPixel = nextY * width + nextX;
        if (!mask[nextPixel]) continue;
        labels[nextPixel] = labels[pixel];
      }
    }
  });
}

function softenTransparentEdges(data, labels, keep, width, height) {
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const pixel = y * width + x;
      const label = labels[pixel];
      if (!label || !keep[label]) continue;

      let transparentNeighbors = 0;
      for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
        for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
          if (!offsetX && !offsetY) continue;
          const neighbor = (y + offsetY) * width + x + offsetX;
          const neighborLabel = labels[neighbor];
          if (!neighborLabel || !keep[neighborLabel]) transparentNeighbors += 1;
        }
      }

      if (!transparentNeighbors) continue;
      const index = pixel * 4;
      data[index + 3] = Math.max(0, data[index + 3] - transparentNeighbors * 12);
    }
  }
}

function softenProductMaskEdges(data, productMask, width, height) {
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const pixel = y * width + x;
      if (!productMask[pixel]) continue;

      let outsideNeighbors = 0;
      for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
        for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
          if (!offsetX && !offsetY) continue;
          if (!productMask[(y + offsetY) * width + x + offsetX]) outsideNeighbors += 1;
        }
      }

      if (!outsideNeighbors) continue;
      const index = pixel * 4;
      data[index + 3] = Math.max(0, data[index + 3] - outsideNeighbors * 8);
    }
  }
}

async function saveEditorResult() {
  const result = state.results.find((item) => item.id === state.editor.resultId);
  if (!result) return;

  const blob = await canvasToBlob(dom.editorImageCanvas, "image/png", 0.96);
  const url = URL.createObjectURL(blob);
  revokeObjectUrl(result.url);
  state.objectUrls.add(url);
  result.blob = blob;
  result.url = url;
  result.size = blob.size;
  result.edited = true;
  renderResults();
}

function getMaskBounds(mask, width, height) {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let pixel = 0; pixel < mask.length; pixel += 1) {
    if (!mask[pixel]) continue;
    const y = Math.floor(pixel / width);
    const x = pixel - y * width;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }

  if (maxX < minX || maxY < minY) return null;
  return { minX, minY, maxX, maxY };
}

function estimateSelectionFillColor(data, mask, width, height, bounds) {
  const samples = [];
  const padding = Math.max(6, Math.round(Math.min(width, height) * 0.018));
  const x1 = Math.max(0, bounds.minX - padding);
  const y1 = Math.max(0, bounds.minY - padding);
  const x2 = Math.min(width - 1, bounds.maxX + padding);
  const y2 = Math.min(height - 1, bounds.maxY + padding);
  const border = Math.max(2, Math.round(padding * 0.45));
  const step = Math.max(1, Math.floor(Math.max(x2 - x1, y2 - y1) / 240));

  for (let y = y1; y <= y2; y += step) {
    for (let x = x1; x <= x2; x += step) {
      const nearBorder = x - x1 <= border || x2 - x <= border || y - y1 <= border || y2 - y <= border;
      const pixel = y * width + x;
      if (!nearBorder || mask[pixel]) continue;
      const index = pixel * 4;
      samples.push([data[index], data[index + 1], data[index + 2], data[index + 3]]);
    }
  }

  if (!samples.length) return { r: 255, g: 255, b: 255, a: 255 };
  return {
    r: medianChannel(samples, 0),
    g: medianChannel(samples, 1),
    b: medianChannel(samples, 2),
    a: Math.max(240, medianChannel(samples, 3)),
  };
}

function softenErasedEdges(data, mask, width, height, fill, bounds) {
  const x1 = Math.max(0, bounds.minX - 1);
  const y1 = Math.max(0, bounds.minY - 1);
  const x2 = Math.min(width - 1, bounds.maxX + 1);
  const y2 = Math.min(height - 1, bounds.maxY + 1);

  for (let y = y1; y <= y2; y += 1) {
    for (let x = x1; x <= x2; x += 1) {
      const pixel = y * width + x;
      if (mask[pixel] || !hasSelectedNeighbor(mask, width, height, x, y)) continue;
      const index = pixel * 4;
      data[index] = clamp(data[index] * 0.65 + fill.r * 0.35);
      data[index + 1] = clamp(data[index + 1] * 0.65 + fill.g * 0.35);
      data[index + 2] = clamp(data[index + 2] * 0.65 + fill.b * 0.35);
      data[index + 3] = Math.max(data[index + 3], fill.a);
    }
  }
}

function hasSelectedNeighbor(mask, width, height, x, y) {
  for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
    const nextY = y + offsetY;
    if (nextY < 0 || nextY >= height) continue;
    for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
      if (!offsetX && !offsetY) continue;
      const nextX = x + offsetX;
      if (nextX < 0 || nextX >= width) continue;
      if (mask[nextY * width + nextX]) return true;
    }
  }
  return false;
}

function requestEraseConfirmation() {
  dom.confirmScrim.classList.remove("hidden");
  dom.confirmScrim.setAttribute("aria-hidden", "false");
  return new Promise((resolve) => {
    state.editor.confirmResolve = resolve;
  });
}

function resolveEraseConfirmation(value) {
  if (!state.editor.confirmResolve) return;
  const resolve = state.editor.confirmResolve;
  state.editor.confirmResolve = null;
  dom.confirmScrim.classList.add("hidden");
  dom.confirmScrim.setAttribute("aria-hidden", "true");
  resolve(value);
}

function clearCanvas(canvas) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

async function downloadAllResults() {
  if (!state.results.length) return;

  try {
    state.results.forEach((result, index) => {
      window.setTimeout(() => {
        downloadBlob(result.blob, result.fileName);
      }, index * 250);
    });

    window.setTimeout(() => {
      clearBatch();
      showView("upload");
      showToast("Descarga iniciada. La configuración se conserva.");
    }, Math.max(650, state.results.length * 250 + 300));
  } catch (error) {
    console.error(error);
    showToast("No se pudo generar la descarga.");
  }
}

function clearBatch() {
  state.files.forEach((item) => revokeObjectUrl(item.url));
  state.files = [];
  clearResultsOnly();
  renderFileList();
}

function clearResultsOnly() {
  state.results.forEach((item) => revokeObjectUrl(item.url));
  state.results = [];
  dom.gallery.innerHTML = "";
}

function revokeObjectUrl(url) {
  if (!url || !state.objectUrls.has(url)) return;
  URL.revokeObjectURL(url);
  state.objectUrls.delete(url);
}

function updateProgress(done, total, label) {
  const percentage = total ? Math.round((done / total) * 100) : 0;
  dom.progressBar.style.width = `${percentage}%`;
  dom.progressCount.textContent = `${done} / ${total}`;
  dom.progressLabel.textContent = label || "Procesando";
}

function showView(view) {
  dom.uploadView.classList.toggle("hidden", view !== "upload");
  dom.progressView.classList.toggle("hidden", view !== "progress");
  dom.resultsView.classList.toggle("hidden", view !== "results");
}

function openSettings() {
  dom.settingsScrim.classList.remove("hidden");
  dom.settingsPanel.classList.remove("hidden");
  dom.settingsPanel.setAttribute("aria-hidden", "false");
}

function closeSettings() {
  dom.settingsScrim.classList.add("hidden");
  dom.settingsPanel.classList.add("hidden");
  dom.settingsPanel.setAttribute("aria-hidden", "true");
}

function openLightbox(url) {
  dom.lightboxImage.src = url;
  dom.lightbox.classList.remove("hidden");
  dom.lightbox.setAttribute("aria-hidden", "false");
}

function closeLightbox() {
  dom.lightbox.classList.add("hidden");
  dom.lightbox.setAttribute("aria-hidden", "true");
  dom.lightboxImage.removeAttribute("src");
}

function showToast(message) {
  window.clearTimeout(state.toastTimer);
  dom.toast.textContent = message;
  dom.toast.classList.remove("hidden");
  state.toastTimer = window.setTimeout(() => {
    dom.toast.classList.add("hidden");
  }, 3600);
}

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("No se pudo exportar la imagen."));
      },
      type,
      quality,
    );
  });
}

function createCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(resolve));
}

function luminance(red, green, blue) {
  return Math.round(red * 0.2126 + green * 0.7152 + blue * 0.0722);
}

function percentile(histogram, count, ratio) {
  const target = Math.min(count, Math.max(1, Math.ceil(count * ratio)));
  let seen = 0;
  for (let i = 0; i < histogram.length; i += 1) {
    seen += histogram[i];
    if (seen >= target) return i;
  }
  return 255;
}

function clamp(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** index;
  return `${value.toFixed(value >= 10 || index === 0 ? 0 : 1)} ${units[index]}`;
}

function isAcceptedImage(file) {
  if (ACCEPTED_TYPES.has(file.type)) return true;
  return /\.(jpe?g|png|webp)$/i.test(file.name);
}

function sanitizeBaseName(name) {
  const base = name.replace(/\.[^.]+$/, "");
  return (
    base
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\w.-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase() || "imagen"
  );
}

function getUniqueName(name, usedNames) {
  if (!usedNames.has(name)) {
    usedNames.add(name);
    return name;
  }
  const extension = name.slice(name.lastIndexOf("."));
  const base = name.slice(0, -extension.length);
  let index = 2;
  let next = `${base}-${index}${extension}`;
  while (usedNames.has(next)) {
    index += 1;
    next = `${base}-${index}${extension}`;
  }
  usedNames.add(next);
  return next;
}

function createId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatDateForFile(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
    String(date.getHours()).padStart(2, "0"),
    String(date.getMinutes()).padStart(2, "0"),
  ].join("");
}

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function createZip(files) {
  const encoder = new TextEncoder();
  const chunks = [];
  const centralDirectory = [];
  let offset = 0;
  const { time, date } = getDosDateTime(new Date());

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const data = new Uint8Array(await file.blob.arrayBuffer());
    const crc = crc32(data);
    const localHeader = createLocalHeader(nameBytes, data.length, crc, time, date);
    chunks.push(localHeader, data);
    centralDirectory.push(createCentralHeader(nameBytes, data.length, crc, time, date, offset));
    offset += localHeader.length + data.length;
  }

  const centralSize = centralDirectory.reduce((sum, item) => sum + item.length, 0);
  const end = createEndOfCentralDirectory(files.length, centralSize, offset);
  return new Blob([...chunks, ...centralDirectory, end], { type: "application/zip" });
}

function createLocalHeader(nameBytes, size, crc, time, date) {
  const header = new Uint8Array(30 + nameBytes.length);
  const view = new DataView(header.buffer);
  view.setUint32(0, 0x04034b50, true);
  view.setUint16(4, 20, true);
  view.setUint16(6, 0x0800, true);
  view.setUint16(8, 0, true);
  view.setUint16(10, time, true);
  view.setUint16(12, date, true);
  view.setUint32(14, crc, true);
  view.setUint32(18, size, true);
  view.setUint32(22, size, true);
  view.setUint16(26, nameBytes.length, true);
  view.setUint16(28, 0, true);
  header.set(nameBytes, 30);
  return header;
}

function createCentralHeader(nameBytes, size, crc, time, date, offset) {
  const header = new Uint8Array(46 + nameBytes.length);
  const view = new DataView(header.buffer);
  view.setUint32(0, 0x02014b50, true);
  view.setUint16(4, 20, true);
  view.setUint16(6, 20, true);
  view.setUint16(8, 0x0800, true);
  view.setUint16(10, 0, true);
  view.setUint16(12, time, true);
  view.setUint16(14, date, true);
  view.setUint32(16, crc, true);
  view.setUint32(20, size, true);
  view.setUint32(24, size, true);
  view.setUint16(28, nameBytes.length, true);
  view.setUint16(30, 0, true);
  view.setUint16(32, 0, true);
  view.setUint16(34, 0, true);
  view.setUint16(36, 0, true);
  view.setUint32(38, 0, true);
  view.setUint32(42, offset, true);
  header.set(nameBytes, 46);
  return header;
}

function createEndOfCentralDirectory(fileCount, centralSize, centralOffset) {
  const header = new Uint8Array(22);
  const view = new DataView(header.buffer);
  view.setUint32(0, 0x06054b50, true);
  view.setUint16(4, 0, true);
  view.setUint16(6, 0, true);
  view.setUint16(8, fileCount, true);
  view.setUint16(10, fileCount, true);
  view.setUint32(12, centralSize, true);
  view.setUint32(16, centralOffset, true);
  view.setUint16(20, 0, true);
  return header;
}

function getDosDateTime(date) {
  const time =
    (date.getHours() << 11) |
    (date.getMinutes() << 5) |
    Math.floor(date.getSeconds() / 2);
  const dosDate =
    ((date.getFullYear() - 1980) << 9) |
    ((date.getMonth() + 1) << 5) |
    date.getDate();
  return { time, date: dosDate };
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let value = i;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[i] = value >>> 0;
  }
  return table;
})();

function crc32(data) {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    crc = crcTable[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
