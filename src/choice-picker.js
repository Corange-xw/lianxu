(function (window) {
  'use strict';
  const T = globalThis.LianxuT;

  const controls = new WeakMap();
  let active;

  function labelOf(select) {
    if (select.getAttribute('aria-label')) return select.getAttribute('aria-label');
    const label = select.labels?.[0]?.cloneNode(true);
    if (!label) return T('选择选项');
    label.querySelectorAll('select,button').forEach(element => element.remove());
    return label.textContent.trim() || T('选择选项');
  }

  function update(select) {
    const control = controls.get(select);
    if (!control) return;
    const value = select.selectedOptions[0]?.textContent.trim() || T('请选择');
    control.textContent = value;
    control.setAttribute('aria-label', T`${labelOf(select)}，${value}`);
    control.disabled = select.matches(':disabled');
    control.hidden = select.hidden;
    if (select.validity.valid) control.removeAttribute('aria-invalid');
  }

  function close() {
    if (!active?.popup.open) return false;
    active.popup.close();
    return true;
  }

  function open(select, control) {
    if (active?.popup.open || select.matches(':disabled') || !select.isConnected) return;
    const popup = document.createElement('dialog');
    popup.id = 'choice-picker';
    popup.className = 'choice-picker';
    popup.setAttribute('aria-labelledby', 'choice-picker-title');
    popup.innerHTML = T('<div class="dialog-header"><h2 id="choice-picker-title"></h2><button type="button" class="icon-button choice-close" aria-label="关闭选项">×</button></div><div class="choice-list"></div>');
    popup.querySelector('h2').textContent = labelOf(select);
    popup.querySelector('.choice-close').addEventListener('click', close);
    const list = popup.querySelector('.choice-list');
    let previousGroup = null;
    let selected;
    for (const option of select.options) {
      if (option.hidden || option.parentElement.hidden) continue;
      const group = option.parentElement.tagName === 'OPTGROUP' ? option.parentElement : null;
      if (group && group !== previousGroup) {
        const heading = document.createElement('h3');
        heading.textContent = group.label;
        list.append(heading);
      }
      previousGroup = group;
      const choice = document.createElement('button');
      choice.type = 'button';
      choice.className = 'choice-option';
      choice.textContent = option.textContent.trim();
      choice.disabled = option.disabled || !!group?.disabled;
      choice.setAttribute('aria-pressed', String(option.selected));
      if (option.selected && !choice.disabled) selected = choice;
      choice.addEventListener('click', () => {
        if (select.isConnected && !select.matches(':disabled') && option.closest('select') === select && !option.disabled && !group?.disabled) {
          if (select.selectedIndex !== option.index) {
            select.selectedIndex = option.index;
            update(select);
            select.dispatchEvent(new Event('input', {bubbles:true}));
            select.dispatchEvent(new Event('change', {bubbles:true}));
          }
        }
        close();
      });
      list.append(choice);
    }
    popup.addEventListener('keydown', event => {
      if (!['ArrowUp','ArrowDown','Home','End'].includes(event.key)) return;
      const choices = [...list.querySelectorAll('button:not(:disabled)')];
      if (!choices.length) return;
      event.preventDefault();
      const index = choices.indexOf(document.activeElement);
      let next = event.key === 'ArrowUp' ? index - 1 : index + 1;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = choices.length - 1;
      choices[Math.max(0, Math.min(choices.length - 1, next))].focus();
    });
    popup.addEventListener('close', () => {
      popup.remove();
      if (active?.popup === popup) active = null;
      control.setAttribute('aria-expanded', 'false');
      if (control.isConnected) control.focus({preventScroll:true});
    }, {once:true});
    document.body.append(popup);
    active = {popup, select};
    control.setAttribute('aria-expanded', 'true');
    popup.showModal();
    (selected || list.querySelector('button:not(:disabled)') || popup.querySelector('.choice-close')).focus();
  }

  function enhance(select) {
    if (!select.isConnected || select.multiple || select.size > 1) return;
    if (!controls.has(select)) {
      // A saved dialog may restore its HTML. Replace the old, unbound proxy.
      if (select.nextElementSibling?.classList.contains('choice-trigger')) select.nextElementSibling.remove();
      const focused = document.activeElement === select;
      const control = document.createElement('button');
      control.type = 'button';
      control.className = 'choice-trigger';
      control.setAttribute('aria-haspopup', 'dialog');
      control.setAttribute('aria-expanded', 'false');
      control.addEventListener('click', () => open(select, control));
      control.addEventListener('focus', () => update(select));
      controls.set(select, control);
      select.classList.add('choice-native');
      select.tabIndex = -1;
      select.setAttribute('aria-hidden', 'true');
      select.after(control);
      if (focused) control.focus({preventScroll:true});
    }
    update(select);
  }

  function install() {
    if (install.done) return;
    install.done = true;
    document.querySelectorAll('select').forEach(enhance);
    new MutationObserver(records => {
      const changed = new Set();
      for (const record of records) {
        const owner = record.target.nodeType === 1 && record.target.closest('select');
        if (owner) changed.add(owner);
        if (record.target.tagName === 'FIELDSET' && record.attributeName === 'disabled') {
          record.target.querySelectorAll('select').forEach(select => changed.add(select));
        }
        for (const element of record.addedNodes) {
          if (element.nodeType !== 1) continue;
          if (element.matches('select')) changed.add(element);
          element.querySelectorAll('select').forEach(select => changed.add(select));
        }
      }
      changed.forEach(enhance);
      if (active && (!active.select.isConnected || active.select.matches(':disabled'))) close();
    }).observe(document.body, {subtree:true, childList:true, attributes:true, attributeFilter:['disabled','selected','label','hidden']});
    document.addEventListener('change', event => update(event.target), true);
    document.addEventListener('click', event => {
      if (event.target.closest('button,input,textarea,a,select')) return;
      const control = controls.get(event.target.closest('label')?.control);
      if (!control) return;
      event.preventDefault();
      control.focus();
    }, true);
    document.addEventListener('invalid', event => {
      const control = controls.get(event.target);
      if (!control) return;
      event.preventDefault();
      control.setAttribute('aria-invalid', 'true');
      control.focus();
      const error = event.target.form?.querySelector('.form-error');
      if (error) error.textContent = T`请完成「${labelOf(event.target)}」`;
    }, true);
  }

  window.LianxuChoicePicker = {install, close};
})(window);
