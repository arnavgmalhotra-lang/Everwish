/* Optional writing inspiration: selecting a prompt never changes the wish. */
(function (root) {
  'use strict';
  const prompts = [
    'What is a little moment with them that you keep coming back to?',
    'What is something about them that makes your days brighter?',
    'What is one adventure you hope you share next year?',
    'When did they make you feel understood or at home?',
    'What small joy do you wish for them in the year ahead?',
    'What would you like to thank them for today?'
  ];
  function attach(button, output) {
    let index = -1;
    button.addEventListener('click', () => {
      index = (index + 1) % prompts.length;
      output.textContent = prompts[index];
      button.textContent = 'Show another prompt';
    });
  }
  const api = { attach, prompts };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WishPrompts = api;
})(typeof window !== 'undefined' ? window : globalThis);
