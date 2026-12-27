(() => {
  'use strict';
  const root = document.documentElement;
  const theme = document.querySelector('[data-theme-switch]');
  const dialog = document.querySelector('#searchbox');
  const search = document.querySelector('[data-search]');
  const input = dialog.querySelector('input');
  const results = dialog.querySelector('.results');
  const status = dialog.querySelector('.result-label');
  const records = JSON.parse(document.getElementById('search-data').textContent);
  const offline = location.protocol === 'file:';

  function themeLabel() {
    const label = root.dataset.theme === 'dark' ? '切换到浅色模式' : '切换到深色模式';
    theme.title = label;
    theme.setAttribute('aria-label', label);
  }
  themeLabel();
  theme.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('kaka.reading', root.dataset.theme); } catch {}
    themeLabel();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && !offline) {
      try { root.dataset.theme = localStorage.getItem('kaka.reading') || 'light'; } catch {}
      themeLabel();
    }
    if (event.persisted && dialog.open) dialog.close();
  });

  // Some browsers isolate local storage for each HTML file.
  if (offline) {
    document.addEventListener('click', event => {
      const link = event.target.closest('a[href]');
      if (!link || link.getAttribute('href').startsWith('#')) return;
      const dest = new URL(link.href);
      if (dest.protocol !== 'file:') return;
      dest.searchParams.set('theme', root.dataset.theme);
      link.href = dest.href;
    }, true);
  }

  const filters = Array.from(document.querySelectorAll('[data-tag]'));
  if (filters.length) {
    const entries = Array.from(document.querySelectorAll('[data-group]'));
    const update = () => {
      const param = new URL(location.href).searchParams.get('tag');
      const value = filters.some(f => f.dataset.tag === param) ? param : '全部';
      for (const button of filters) button.setAttribute('aria-pressed', String(value === button.dataset.tag));
      let shown = 0;
      for (const row of entries) {
        row.hidden = value !== '全部' && value !== row.dataset.group;
        if (!row.hidden) shown++;
      }
      document.getElementById('filter-status').textContent = value + '，' + shown + ' 篇文章';
    };
    filters.forEach(button => button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      const dest = new URL(location.href);
      dest.hash = '';
      if (button.dataset.tag === '全部') dest.searchParams.delete('tag');
      else dest.searchParams.set('tag', button.dataset.tag);
      if (offline) dest.searchParams.set('theme', root.dataset.theme);
      try { history.pushState(null, '', dest); } catch { location.href = dest.href; return; }
      update();
    }));
    addEventListener('popstate', update);
    update();
  }

  function highlight(parent, str, term) {
    const index = term ? str.toLowerCase().indexOf(term) : -1;
    if (index < 0) { parent.textContent = str; return; }
    const mark = document.createElement('mark');
    mark.textContent = str.slice(index, index + term.length);
    parent.append(str.slice(0,index), mark, str.slice(index+term.length));
  }

  function renderResults() {
    const q = input.value.trim().toLowerCase();
    const found = records.map(record => {
      const values = [record.title, record.label, record.summary, record.text];
      return { record, rank: values.findIndex(s => s.toLowerCase().includes(q)) };
    }).filter(item => item.rank !== -1).sort((a,b) => a.rank - b.rank);
    status.textContent = !q ? '全部文章与作品' : found.length ? '找到 ' + found.length + ' 条结果' : '没有找到相关内容，试试更短的关键词。';
    results.replaceChildren();
    for (const {record,rank} of found) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      const row = document.createElement('div');
      const title = document.createElement('strong');
      const label = document.createElement('small');
      const text = document.createElement('p');
      highlight(title, record.title, q);
      highlight(label, record.label, q);
      let excerpt = record.summary;
      if (rank === 3) {
        const i = record.text.toLowerCase().indexOf(q);
        const from = Math.max(0,i-17), to = Math.min(record.text.length, i+q.length+30);
        excerpt = (from ? '…' : '') + record.text.slice(from,to) + (to<record.text.length ? '…' : '');
      }
      highlight(text, excerpt, q);
      row.append(title,label);
      a.href = record.link;
      a.append(row,text);
      li.append(a);
      results.append(li);
    }
    results.scrollTop = 0;
  }
  function openSearch() {
    if (dialog.open) return;
    input.value = '';
    renderResults();
    dialog.showModal();
    input.focus({ preventScroll: true });
  }
  search.addEventListener('click', openSearch);
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    const bounds = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom)) dialog.close();
  });
  input.addEventListener('input', renderResults);
  dialog.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    results.querySelector('a')?.click();
  });
  document.addEventListener('keydown', event => {
    if (event.isComposing || event.altKey) return;
    if (dialog.open) {
      if (event.key === 'Escape') {
        event.preventDefault();
        dialog.close();
      }
      if (!['ArrowDown','ArrowUp'].includes(event.key)) return;
      const links = Array.from(results.querySelectorAll('a'));
      const idx = links.indexOf(document.activeElement);
      const target = event.key === 'ArrowDown' ? links[idx+1] : links[idx-1];
      event.preventDefault();
      (target || input).focus();
    } else if (event.key === '/' || ((event.ctrlKey || event.metaKey) && event.key === 'k')) {
      event.preventDefault();
      openSearch();
    }
  });
})();
