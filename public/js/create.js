/* Deco My Tree — create + share flow */
(function () {
  'use strict';
  const { icon, api, toast, copy, setMine, escapeHtml } = window.DM;
  DMChrome.mount({});

  const state = { style: 'forest', topper: 'star', code: null };
  const $ = id => document.getElementById(id);

  const previewTree = $('previewTree');
  function drawPreview() {
    previewTree.innerHTML = DecoArt.treeSVG({ style: state.style, topper: state.topper });
  }
  drawPreview();

  /* pickers */
  const stylePicker = $('stylePicker');
  const topperPicker = $('topperPicker');
  stylePicker.innerHTML = DM.pickerStyles(state.style);
  stylePicker.classList.add('picker-styles');
  topperPicker.innerHTML = DM.pickerToppers(state.topper);

  stylePicker.addEventListener('click', e => {
    const b = e.target.closest('[data-style]');
    if (!b) return;
    state.style = b.dataset.style;
    stylePicker.querySelectorAll('.pick').forEach(p => p.classList.toggle('selected', p === b));
    drawPreview();
    if (state.code) saveLook();
  });
  topperPicker.addEventListener('click', e => {
    const b = e.target.closest('[data-topper]');
    if (!b) return;
    state.topper = b.dataset.topper;
    topperPicker.querySelectorAll('.pick').forEach(p => p.classList.toggle('selected', p === b));
    drawPreview();
    if (state.code) saveLook();
  });

  /* live preview text */
  const nameInput = $('nameInput');
  const ownerInput = $('ownerInput');
  const noteInput = $('noteInput');
  const nameCount = $('nameCount');

  try { ownerInput.value = localStorage.getItem('deco:name') || ''; } catch (e) {}

  const refreshLabels = () => {
    const name = nameInput.value.trim() || 'My Christmas tree';
    const owner = ownerInput.value.trim() || 'You';
    $('previewName').textContent = name;
    $('previewOwner').textContent = 'A tree by ' + owner;
    nameCount.textContent = nameInput.value.length + '/40';
  };
  [nameInput, ownerInput, noteInput].forEach(el => el.addEventListener('input', refreshLabels));
  refreshLabels();

  /* create */
  const createBtn = $('createBtn');
  const form = $('createForm');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const name = nameInput.value.trim();
    if (!name) { nameInput.focus(); return toast('Give your tree a name first.'); }
    createBtn.disabled = true;
    createBtn.textContent = 'Planting your tree…';
    try {
      const d = await api('/trees', {
        method: 'POST',
        body: {
          name, style: state.style, topper: state.topper,
          owner: ownerInput.value.trim(), note: noteInput.value.trim(),
          ownerToken: DM.deviceToken()
        }
      });
      state.code = d.code;
      setMine(d.code);
      showShare(d.tree);
    } catch (err) {
      toast(err.message || 'Could not create your tree. Try again?');
      createBtn.disabled = false;
      createBtn.textContent = 'Create my tree';
    }
  });

  async function saveLook() {
    if (!state.code) return;
    try {
      await api('/trees/' + state.code, { method: 'PATCH', body: { style: state.style, topper: state.topper } });
      toast('Look saved');
    } catch (e) { toast('Could not save the look'); }
  }

  /* share */
  let url = '';
  function showShare(tree) {
    url = location.origin + '/t/' + tree.code;
    try { localStorage.setItem('deco:name', ownerInput.value.trim() || tree.owner); } catch (e) {}
    $('createPanel').hidden = true;
    const panel = $('sharePanel');
    panel.hidden = false;
    $('shareName').textContent = tree.name;
    $('shareOwner').textContent = 'A tree by ' + tree.owner;
    $('shareLink').textContent = url.replace(/^https?:\/\//, '');
    $('openTreeBtn').href = '/t/' + tree.code;
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    previewTree.scrollIntoView && window.scrollTo({ top: 0, behavior: 'smooth' });
    if (navigator.share) $('nativeBtn').hidden = false;
  }

  const shareText = () => {
    const name = $('shareName').textContent || 'my tree';
    return `Decorate my Christmas tree "${name}" — hang an ornament with a wish. It opens on Dec 25 🎄`;
  };

  $('copyLinkBtn').addEventListener('click', async () => {
    const ok = await copy(url);
    toast(ok ? 'Link copied — share the joy!' : 'Copy failed, select the link manually.');
  });
  $('waBtn').addEventListener('click', () => {
    window.open('https://wa.me/?text=' + encodeURIComponent(shareText() + ' ' + url), '_blank', 'noopener');
  });
  $('tgBtn').addEventListener('click', () => {
    window.open('https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(shareText()), '_blank', 'noopener');
  });
  $('xBtn').addEventListener('click', () => {
    window.open('https://twitter.com/intent/tweet?text=' + encodeURIComponent(shareText()) + '&url=' + encodeURIComponent(url), '_blank', 'noopener');
  });
  $('nativeBtn').addEventListener('click', async () => {
    try { await navigator.share({ title: 'Deco My Tree', text: shareText(), url }); } catch (e) {}
  });
  $('editStyleBtn').addEventListener('click', () => {
    $('sharePanel').hidden = true;
    $('createPanel').hidden = false;
    createBtn.disabled = false;
    createBtn.textContent = 'Save my tree';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
})();
