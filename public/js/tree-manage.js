/* Pure helpers for the owner controls: settings payloads, button and list
   wording, report reasons and the keepsake book. No DOM access in here. */
(function (root) {
  'use strict';
  const PASSCODE_MIN = 4, PASSCODE_MAX = 40, WISH_LIMIT_MAX = 500;
  const REPORT_REASONS = [
    ['harassment', 'Harassment or bullying'],
    ['personal-info', 'Shares private or personal information'],
    ['spam', 'Spam or advertising'],
    ['sexual', 'Sexual or inappropriate content'],
    ['other', 'Something else']
  ];
  const ATTACHMENT_NAMES = { photo: 'photo', voice: 'voice message', video: 'video' };

  // Turn the Manage-tree form into a settings PATCH body, or explain what is wrong.
  //   isPrivate  checkbox state        passcode  what the owner typed (may be blank)
  //   hasPasscode a passcode is already set
  function settingsPayload(form) {
    const f = form || {};
    const out = { paused: !!f.paused, hideNames: !!f.hideNames, hideCount: !!f.hideCount, approve: !!f.approve };
    const passcode = String(f.passcode == null ? '' : f.passcode).trim();
    if (!f.isPrivate) out.passcode = '';
    else if (passcode) {
      if (passcode.length < PASSCODE_MIN || passcode.length > PASSCODE_MAX) {
        return { error: 'Choose a passcode of ' + PASSCODE_MIN + ' to ' + PASSCODE_MAX + ' characters.' };
      }
      out.passcode = passcode;
    } else if (!f.hasPasscode) return { error: 'Enter a passcode to make this tree private.' };
    const raw = String(f.maxWishes == null ? '' : f.maxWishes).trim();
    const max = raw === '' ? 0 : Number(raw);
    if (!Number.isInteger(max) || max < 0 || max > WISH_LIMIT_MAX) {
      return { error: 'The wish limit must be a whole number from 0 to ' + WISH_LIMIT_MAX + ' (0 means no limit).' };
    }
    out.maxWishes = max;
    return { body: out };
  }

  // Wording and state of the "Hang a wish" button.
  function hangState(tree, hung, isOwner) {
    if (hung) return { disabled: true, label: 'You hung your wish ✓', title: '' };
    if (tree && tree.paused) {
      return { disabled: true, label: 'Wishes are paused', title: isOwner ? 'New wishes are paused. Resume them in Manage tree.' : 'The tree owner has paused new wishes.' };
    }
    if (tree && tree.full) {
      return { disabled: true, label: 'Tree is full', title: isOwner ? 'This tree has reached its wish limit. Raise it in Manage tree.' : 'This tree has reached its wish limit.' };
    }
    return { disabled: false, label: isOwner ? 'Hang a wish on your own tree' : 'Hang a wish', title: '' };
  }

  // Status shown next to a sender in the wish list.
  function wishStatus(w, isOpen, openLabel) {
    const mine = w.preview != null;
    if (w.pending) {
      return mine
        ? { lock: 'your wish · waiting for approval', title: 'Your wish is waiting for the tree owner to approve it' }
        : { lock: 'waiting for your approval', title: 'Waiting for you to approve or reject this wish' };
    }
    if (mine) return { lock: 'your wish', title: 'Your wish' };
    if (w.opened) return { lock: 'open · read it', title: 'Wish is open — tap to read' };
    if (isOpen) return { lock: 'private', title: 'Private wish' };
    return { lock: 'sealed', title: 'Sealed until ' + openLabel };
  }

  function reportOptions(selected) {
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    return REPORT_REASONS.map(([id, label]) => '<option value="' + esc(id) + '"' + (id === selected ? ' selected' : '') + '>' + esc(label) + '</option>').join('');
  }

  function slug(name) {
    const out = String(name == null ? '' : name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
    return out || 'tree';
  }

  function oneLine(value, fallback) {
    const text = String(value == null || value === '' ? fallback : value).replace(/[\r\n]+/g, ' ').trim();
    return text || fallback;
  }
  function day(value) {
    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : 'an unknown date';
  }
  function indent(text) {
    return String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n').map(line => '   ' + line).join('\n');
  }

  // A readable keepsake book built from the owner's JSON export. Sealed wishes
  // are counted but never written out, so the file cannot spoil the surprise.
  function keepsakeBook(data) {
    const tree = (data && data.tree) || {};
    const wishes = data && Array.isArray(data.wishes) ? data.wishes : [];
    const lines = [
      'A Wishbough keepsake book', '',
      'Tree: ' + oneLine(tree.name, 'Untitled tree'),
      'For: ' + oneLine(tree.owner, 'Tree owner'),
      'Exported: ' + day(data && data.exportedAt),
      tree.opened ? 'Wishes are open.' : 'Wishes open ' + oneLine(tree.opensOn, 'later') + '.',
      ''
    ];
    const readable = wishes.filter(w => w && !w.sealed && typeof w.message === 'string');
    const sealed = wishes.length - readable.length;
    if (!readable.length) lines.push('No readable wishes yet.', '');
    readable.forEach((w, i) => {
      lines.push((i + 1) + '. From ' + oneLine(w.from, 'A friend') + ' · ' + day(w.createdAt), '');
      lines.push(indent(w.message));
      if (w.transcript) lines.push('', '   Media transcript', indent(w.transcript));
      if (w.response && (w.response.message || w.response.reaction)) {
        lines.push('', '   Reply from the tree owner' + (w.response.reaction ? ' ' + w.response.reaction : ''));
        if (w.response.message) lines.push(indent(w.response.message));
      }
      const attachments = w.attachments || {};
      const names = Object.keys(ATTACHMENT_NAMES).filter(kind => attachments[kind]).map(kind => ATTACHMENT_NAMES[kind]);
      if (names.length) lines.push('', '   Attachments on the tree: ' + names.join(', '));
      if (w.pending) lines.push('', '   (Waiting for approval — not on the tree yet.)');
      lines.push('');
    });
    if (sealed) lines.push(sealed + (sealed === 1 ? ' wish is' : ' wishes are') + ' still sealed and not included.');
    lines.push('Photos, voice messages and videos are not included in this file.');
    return lines.join('\n') + '\n';
  }

  const api = { settingsPayload, hangState, wishStatus, reportOptions, slug, keepsakeBook, REPORT_REASONS, PASSCODE_MIN, PASSCODE_MAX, WISH_LIMIT_MAX };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TreeManage = api;
})(typeof window !== 'undefined' ? window : globalThis);
