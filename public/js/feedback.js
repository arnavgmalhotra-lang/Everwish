/* Deco My Tree — Feedback */
(function () {
  'use strict';
  const { api, toast } = window.DM;
  DMChrome.mount({});

  let kind = 'Idea';
  const chips = document.getElementById('kindChips');
  chips.addEventListener('click', e => {
    const b = e.target.closest('[data-kind]');
    if (!b) return;
    kind = b.dataset.kind;
    chips.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t === b));
  });

  const msg = document.getElementById('fbMessage');
  const count = document.getElementById('fbCount');
  msg.addEventListener('input', () => { count.textContent = msg.value.length + '/1200'; });

  document.getElementById('feedbackForm').addEventListener('submit', async e => {
    e.preventDefault();
    const message = msg.value.trim();
    if (!message) { msg.focus(); return toast('Write a message first.'); }
    try {
      await api('/feedback', {
        method: 'POST',
        body: {
          kind, message,
          name: document.getElementById('fbName').value.trim(),
          email: document.getElementById('fbEmail').value.trim()
        }
      });
      document.getElementById('feedbackPanel').innerHTML = `
        <div class="thanks-box">
          <div class="big">💌</div>
          <h2 style="margin:8px 0 4px">Thank you — really.</h2>
          <p class="muted">Your note is in. Ideas like yours are how the tree keeps getting better.</p>
          <a class="btn btn-ghost" href="/">Back to the tree</a>
        </div>`;
    } catch (err) {
      toast(err.message || 'Could not send that. Try again?');
    }
  });
})();
