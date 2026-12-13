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
  const collections = {
    general: prompts,
    birthday: [
      'What is a favorite memory from a year of knowing them?',
      'What quality of theirs deserves celebrating today?',
      'What do you hope this next year brings them?',
      'What little birthday tradition would you love to share?'
    ],
    anniversary: [
      'What shared moment tells the story of your connection?',
      'What has grown stronger between you over time?',
      'What ordinary day together became a favorite memory?',
      'What do you hope you will celebrate together next?'
    ],
    graduation: [
      'What effort or challenge are you proud to have seen them overcome?',
      'What strength will they carry into their next chapter?',
      'What moment from their journey deserves remembering?',
      'What encouragement would you offer for the road ahead?'
    ],
    friendship: [
      'When did this friend make an ordinary day feel special?',
      'What do you appreciate about how they show up for you?',
      'What story always makes you smile when you remember it?',
      'What new memory would you love to make together?'
    ],
    christmas: [
      'What cozy holiday memory do you share with them?',
      'What kindness of theirs felt like a gift?',
      'What simple joy do you wish them this season?',
      'What tradition or gathering would you love to share?'
    ],
    other: [
      'What makes this moment worth celebrating?',
      'What have they done that deserves a little recognition?',
      'What memory captures how far they have come?',
      'What do you hope comes next for them?'
    ]
  };
  function attach(button, output, options) {
    const select = options && options.select;
    let category = options && Object.prototype.hasOwnProperty.call(collections, options.occasion) ? options.occasion : 'general';
    let index = -1;
    if (select) {
      select.value = category;
      select.addEventListener('change', () => {
        category = Object.prototype.hasOwnProperty.call(collections, select.value) ? select.value : 'general';
        index = -1;
        output.textContent = 'Choose a prompt for inspiration; it will not change your wish.';
        button.textContent = 'Show me a prompt';
      });
    }
    button.addEventListener('click', () => {
      const set = collections[category];
      index = (index + 1) % set.length;
      output.textContent = set[index];
      button.textContent = 'Show another prompt';
    });
  }
  const api = { attach, prompts, collections };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WishPrompts = api;
})(typeof window !== 'undefined' ? window : globalThis);
