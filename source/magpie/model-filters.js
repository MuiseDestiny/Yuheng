// Filter the current catalog, never the target IDs used by the test runner.
export function mountModelFilters({node,icon,sidebar,list,onChange}) {
  const button = node("button","icon-button");
  button.type = "button";
  button.id = "modelFilter";
  button.title = "筛选模型";
  button.setAttribute("aria-label",button.title);
  button.setAttribute("aria-haspopup","dialog");
  button.append(icon("funnel"));
  const panel = node("div","model-filters");
  panel.id = "modelFilters";
  panel.setAttribute("popover","auto");
  panel.setAttribute("role","dialog");
  panel.setAttribute("aria-label","筛选模型");
  button.setAttribute("popovertarget",panel.id);
  const header = node("header");
  const reset = node("button","subtle-button","重置");
  const close = node("button","icon-button");
  close.setAttribute("aria-label","关闭筛选");
  close.append(icon("x"));
  close.addEventListener("click",()=>panel.hidePopover());
  header.append(node("strong","","筛选模型"),reset,close);
  const providers = new Set(), models = new Set();
  const group = title => {
    const box = node("fieldset");
    box.append(node("legend","",title),node("div","filter-choices"));
    return box;
  };
  const sources = group("供应商"), names = group("模型");
  const account = node("select");
  account.id = "filterAccount";
  for (const [value,label] of [["","不限账号"],["auto","自动分配"],["pinned","指定账号"],["enabled","已启用账号"],["disabled","已停用账号"]]) {
    account.add(new Option(label,value));
  }
  const control = node("span","select-control"), arrow = icon("chevron-down");
  arrow.classList.add("select-chevron");
  control.append(account,arrow);
  const footer = node("div","filter-footer");
  const status = node("span");
  status.setAttribute("role","status");
  account.setAttribute("aria-label","按账号筛选");
  footer.append(control,status);
  panel.append(header,sources,names,footer);
  document.body.append(panel);

  const rows = () => list.querySelectorAll(".model-choice");
  const includes = (values,key) => !values.size || values.has(key);
  function eligible(row,searching) {
    const d = row.dataset;
    if (account.value === "pinned") return row.classList.contains("account-choice");
    if (account.value) return d.account === account.value;
    if (searching || row.classList.contains("is-selected")) return true;
    return !d.duplicateRoute && (!d.pinOnly || models.has(d.model));
  }
  function matches(row,searching) {
    return eligible(row,searching) && includes(providers,row.dataset.provider) && includes(models,row.dataset.model);
  }
  function renderGroup(group,values,choices) {
    const container = group.lastElementChild;
    container.replaceChildren();
    for (const [value,row] of choices) {
      const source = group===sources;
      const label = source ? row.querySelector(".model-source").textContent : value;
      const chip = node("button","filter-choice");
      chip.type = "button";
      chip.title = source && value && value!==label ? label+" · "+value : label;
      chip.setAttribute("aria-pressed",String(values.has(value)));
      if (source) chip.append(row.querySelector(".provider-mark").cloneNode(true));
      chip.append(node("span","",label));
      chip.addEventListener("click",()=>{
        if (values.has(value)) values.delete(value);
        else values.add(value);
        chip.setAttribute("aria-pressed",String(values.has(value)));
        if (source) renderModels();
        onChange();
      });
      container.append(chip);
    }
    if (!choices.size) container.append(node("small","","暂无匹配项"));
  }
  function renderModels() {
    const choices = new Map();
    for (const row of rows()) {
      const {provider,model} = row.dataset;
      if (models.has(model) || (includes(providers,provider) && eligible(row,false))) choices.set(model,row);
    }
    renderGroup(names,models,choices);
  }
  function render() {
    const choices = new Map();
    for (const row of rows()) if (!choices.has(row.dataset.provider)) choices.set(row.dataset.provider,row);
    renderGroup(sources,providers,choices);
    renderModels();
  }
  account.addEventListener("change",()=>{renderModels();onChange();});
  reset.addEventListener("click",()=>{
    providers.clear();
    models.clear();
    account.value = "";
    render();
    onChange();
    close.focus({preventScroll:true});
  });
  function position() {
    const top = button.getBoundingClientRect().bottom + 6;
    panel.style.top = top+"px";
    panel.style.left = Math.max(6,Math.min(sidebar.getBoundingClientRect().left+5,innerWidth-286))+"px";
    panel.style.maxHeight = Math.max(80,innerHeight-top-8)+"px";
  }
  function keys(event) {
    // Escape dismisses the popover, not the test behind it.
    if (event.key==="Escape" || (event.key==="Enter" && (event.metaKey || event.ctrlKey))) event.stopPropagation();
  }
  panel.addEventListener("beforetoggle",event=>{
    if (event.newState==="open") {
      render();
      position();
      window.addEventListener("resize",position);
      window.addEventListener("keydown",keys,true);
    } else {
      window.removeEventListener("resize",position);
      window.removeEventListener("keydown",keys,true);
    }
  });
  return {
    button,matches,
    get active() { return Boolean(providers.size || models.size || account.value); },
    sync() {
      const current = [...rows()];
      for (const id of providers) if (!current.some(r=>r.dataset.provider===id)) providers.delete(id);
      for (const id of models) if (!current.some(r=>r.dataset.model===id)) models.delete(id);
      if (panel.matches(":popover-open")) render();
    },
    update(total,hidden) {
      reset.disabled = !this.active;
      button.classList.toggle("filtered",this.active);
      button.setAttribute("aria-pressed",String(this.active));
      button.title = this.active ? "已筛选 · 点击调整或重置" : "筛选模型";
      status.textContent = hidden ? `另有 ${hidden} 项已选` : `显示 ${total} 项`;
    },
  };
}
