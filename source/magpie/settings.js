import { targetInfo } from "./result-view.js";

// Keep the workbench's native fields, validation and submit handlers. Magpie
// owns the connection and model ID, so only the local overrides are editable.
export function mountSettings({ui, node, icon, platform, openDialog, renderProviderIcon, copyText}) {
  const {modelDialog, batchDialog, modelForm, batchForm, advancedParameters, pricingParameters} = ui;
  ui.batchModelEnabled.closest(".batch-field").remove();
  ui.modelBaseUrl.closest(".form-field").remove();
  ui.modelApiKey.closest(".form-field").remove();
  ui.modelId.readOnly = true;
  ui.modelId.closest(".form-field").hidden = true;
  ui.loadModels.remove();
  ui.configurationTools.remove();
  ui.importConfiguration.remove();
  for (const select of [ui.modelProtocol, ui.batchProtocol]) {
    select.querySelector('option[value="gemini"]')?.remove();
  }

  function prepareForm(form) {
    const dialog = form.closest("dialog");
    dialog.classList.add("settings-dialog");
    const header = form.querySelector(".modal-heading");
    header.querySelector(".eyebrow").remove();
    const title = header.querySelector("h2");
    const heading = node("div","settings-title");
    title.replaceWith(heading);
    heading.append(title);
    const mark = node("span","provider-icon");
    header.prepend(mark);
    const save = form.querySelector('button[type="submit"]');
    // The scripts-only sandbox blocks native submission before "submit" fires.
    save.type = "button";
    save.addEventListener("click", () => {
      if (form.reportValidity()) form.dispatchEvent(new Event("submit", { cancelable: true }));
    });
    form.addEventListener("keydown", event => {
      if (event.key === "Enter" && event.target.tagName === "INPUT" && !event.isComposing) {
        event.preventDefault();
        save.click();
      }
    });
    form.addEventListener("invalid", event => {
      const section = event.target.closest("details");
      if (section) section.open = true;
    },true);
    return {heading, title, mark, save};
  }

  const model = prepareForm(modelForm);
  model.title.textContent = "模型设置";
  const route = node("span","settings-route");
  const paused = node("span","result-paused","已停用");
  route.id = "settingsRoute";
  modelDialog.setAttribute("aria-describedby","settingsRoute settingsModelId");
  model.heading.append(route,paused);
  const identity = node("div","settings-id");
  const path = node("span");
  path.id = "settingsModelId";
  const copy = node("button","icon-button");
  copy.type = "button";
  copy.title = "复制模型 ID";
  copy.setAttribute("aria-label",copy.title);
  copy.append(icon("copy"));
  copy.addEventListener("click",()=>void copyText(ui.modelId.value));
  identity.append(path,copy);
  model.heading.after(identity);
  modelForm.querySelector('label[for="modelName"]').textContent = "显示名称";
  ui.modelName.placeholder = "输入显示名称";
  modelForm.querySelector('label[for="modelTemperature"]').textContent = "温度";
  model.save.textContent = "保存";
  const options = node("div","settings-options");
  advancedParameters.before(options);
  options.append(advancedParameters,pricingParameters);
  const preview = node("span","settings-preview");
  advancedParameters.querySelector("summary").lastElementChild.before(preview);
  const unit = pricingParameters.querySelector(".pricing-unit");
  pricingParameters.querySelector(".pricing-note").textContent = "留空表示未知，填 0 表示免费。估算不含折扣、税费及 Claude 缓存写入加价。";
  const prices = [ui.inputPrice,ui.cachedInputPrice,ui.outputPrice];
  function updatePreview() {
    const effort = ui.modelEffort.selectedOptions[0]?.textContent || "默认";
    preview.textContent = `思考 ${effort} · 温度 ${ui.modelTemperature.value || "默认"}`;
    ui.modelTemperature.placeholder = `默认 (0–${ui.modelTemperature.max})`;
    unit.textContent = pricingParameters.open || prices.some(input=>input.value !== "") ? "USD / 百万 Token" : "未设置";
  }
  advancedParameters.addEventListener("input",updatePreview);
  ui.modelProtocol.addEventListener("change",updatePreview);
  pricingParameters.addEventListener("toggle",updatePreview);
  modelForm.querySelector(".modal-footer").prepend(node("small","","仅在玉衡内生效"));

  const batch = prepareForm(batchForm);
  batch.title.textContent = "批量设置";
  batch.mark.append(icon("settings-2"));
  const count = node("span","settings-route");
  batch.heading.append(count);
  batch.heading.after(ui.batchDescription);
  ui.batchDescription.textContent = "只修改勾选的参数";
  batchDialog.setAttribute("aria-describedby","batchDescription");
  batchForm.querySelector(".modal-content").prepend(ui.batchProtocol.closest(".batch-field"));
  ui.batchTemperatureEnabled.parentElement.replaceChildren(ui.batchTemperatureEnabled,"温度");
  for (const field of batchForm.querySelectorAll(".batch-field")) {
    field.querySelector("select,input[type=number]").setAttribute("aria-label",field.querySelector("label").textContent.trim());
  }
  batchForm.addEventListener("change",()=>{
    batch.save.disabled = !batchForm.querySelector("input:checked");
    ui.batchError.hidden = true;
  });
  return {
    edit(config) {
      if (!config) return;
      const info = targetInfo(config,platform);
      const mark = node("span","provider-icon");
      if (info.family) renderProviderIcon(mark,info.family);
      else mark.append(icon("server"));
      model.mark.replaceWith(mark);
      model.mark = mark;
      route.textContent = route.title = info.routeLabel;
      paused.hidden = !info.paused;
      path.textContent = path.title = config.model;
      updatePreview();
      openDialog(modelDialog,ui.modelName);
      modelDialog.querySelector(".modal-content").scrollTop = 0;
    },
    batch(size) {
      count.textContent = size + " 个模型";
      batch.save.disabled = true;
      openDialog(batchDialog,ui.batchProtocolEnabled);
      batchDialog.querySelector(".modal-content").scrollTop = 0;
    },
  };
}
