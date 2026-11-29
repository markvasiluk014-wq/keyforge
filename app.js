const $ = (selector) => document.querySelector(selector);
const passwordPanel = $('#password-panel');
const numbersPanel = $('#numbers-panel');
const nicknamesPanel = $('#nicknames-panel');
const mainMenu = $('#main-menu');

function showView(view) {
  mainMenu.hidden = view !== 'home';
  passwordPanel.hidden = view !== 'password';
  numbersPanel.hidden = view !== 'numbers';
  nicknamesPanel.hidden = view !== 'nicknames';
  $('#menu-button').hidden = view === 'home';
}
$('#home-button').addEventListener('click', () => showView('home'));
$('#menu-button').addEventListener('click', () => showView('home'));
$('#open-password').addEventListener('click', () => showView('password'));
$('#open-numbers').addEventListener('click', () => showView('numbers'));
$('#open-nicknames').addEventListener('click', () => showView('nicknames'));

// Rejection sampling avoids the modulo bias of randomByte % alphabet.length.
function randomInt(maxExclusive) {
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buffer = new Uint32Array(1);
  let value;
  do {
    crypto.getRandomValues(buffer);
    value = buffer[0];
  } while (value >= limit);
  return value % maxExclusive;
}

function secureBigIntBelow(maxExclusive) {
  if (maxExclusive <= 0n) throw new Error('Диапазон должен быть больше нуля.');
  const bitCount = maxExclusive.toString(2).length;
  const byteCount = Math.ceil(bitCount / 8);
  const excessBits = byteCount * 8 - bitCount;
  const bytes = new Uint8Array(byteCount);
  let value;
  do {
    crypto.getRandomValues(bytes);
    if (excessBits) bytes[0] &= 0xff >>> excessBits;
    value = 0n;
    for (const byte of bytes) value = (value << 8n) | BigInt(byte);
  } while (value >= maxExclusive);
  return value;
}

function secureShuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

const ambiguous = new Set('0O1Il|`\''.split(''));
function cleanAlphabet(alphabet, avoid) {
  return avoid ? [...alphabet].filter((char) => !ambiguous.has(char)).join('') : alphabet;
}

$('#password-length').addEventListener('input', (event) => {
  const value = Number(event.target.value);
  $('#length-value').value = value;
  const percent = ((value - 8) / (64 - 8)) * 100;
  event.target.style.background = `linear-gradient(to right,#16814a 0%,#16814a ${percent}%,#e8ece8 ${percent}%,#e8ece8 100%)`;
});

$('#password-style').addEventListener('change', (event) => {
  const style = event.target.value;
  const wordMode = style !== 'complex';
  $('#character-options').hidden = wordMode;
  $('#character-options-checks').hidden = wordMode;
  $('#avoid-option').hidden = wordMode;
  $('#word-options').hidden = !wordMode;
  $('#word-extra-label').textContent = style === 'word-repeat' ? 'Повторов последней буквы' : 'Цифр в конце';
  $('#word-hint').textContent = style === 'word-repeat'
    ? 'Например: secretttt. Такой пароль проще запомнить, но и легче угадать.'
    : 'Например: apple123. Такой пароль проще запомнить, но и легче угадать.';
});

$('#generate-password').addEventListener('click', () => {
  const length = Number($('#password-length').value);
  const count = Number($('#password-count').value);
  if (!Number.isInteger(count) || count < 1 || count > 50) {
    $('#password-status').textContent = 'Количество должно быть от 1 до 50';
    return;
  }
  const style = $('#password-style').value;
  let passwords = [];
  if (style === 'word' || style === 'word-repeat') {
    const words = ['apple','secret','comet','maple','river','tiger','panda','planet','silver','candle','forest','rocket','velvet','island','coffee','marble','sunset','puzzle','kitten','castle','orange','winter','button','meadow','pepper','dragon','pocket','window','bright','little','thunder','breeze','coral','meteor','garden','cookie','planet','sugar','anchor','violet','copper','lantern','muffin','falcon','dolphin','hazel','bubble','pepper','crystal','sprout','turtle','sunny','pixel','mango','harbor','cloud','acorn','starry','bamboo','cactus','ginger'];
    const extraCount = Number($('#word-extra-count').value);
    for (let n = 0; n < count; n++) {
      const word = words[randomInt(words.length)];
      const extra = style === 'word'
        ? String(secureBigIntBelow(10n ** BigInt(extraCount))).padStart(extraCount, '0')
        : word.at(-1).repeat(extraCount);
      passwords.push(word + extra);
    }
  } else {
    const avoid = $('#avoid-ambiguous').checked;
    const groups = [];
    if ($('#include-upper').checked) groups.push(cleanAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZ', avoid));
    if ($('#include-lower').checked) groups.push(cleanAlphabet('abcdefghijklmnopqrstuvwxyz', avoid));
    if ($('#include-numbers').checked) groups.push(cleanAlphabet('0123456789', avoid));
    if ($('#include-symbols').checked) groups.push('!#$%&*+-=?@^_~');
    const usableGroups = groups.filter((group) => group.length > 0);
    if (!usableGroups.length) {
      $('#password-status').textContent = 'Выберите хотя бы один тип символов';
      return;
    }
    const alphabet = [...new Set(usableGroups.join(''))].join('');
    for (let n = 0; n < count; n++) {
      const result = [];
      for (const group of usableGroups) result.push(group[randomInt(group.length)]);
      while (result.length < length) result.push(alphabet[randomInt(alphabet.length)]);
      passwords.push(secureShuffle(result).join(''));
    }
  }
  const container = $('#password-results');
  container.replaceChildren(...passwords.map((password, index) => {
    const row = document.createElement('div');
    row.className = 'password-item';
    const input = document.createElement('input');
    input.type = 'text';
    input.value = password;
    input.readOnly = true;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', `Пароль ${index + 1}`);
    const reveal = document.createElement('button');
    reveal.className = 'icon-button';
    reveal.type = 'button';
    reveal.dataset.action = 'reveal';
    reveal.setAttribute('aria-label', 'Скрыть пароль');
    reveal.title = 'Скрыть пароль';
    reveal.textContent = '◉';
    const copy = document.createElement('button');
    copy.className = 'icon-button';
    copy.type = 'button';
    copy.dataset.action = 'copy';
    copy.setAttribute('aria-label', 'Скопировать пароль');
    copy.title = 'Скопировать';
    copy.textContent = '▢';
    row.append(input, reveal, copy);
    return row;
  }));
  $('#copy-passwords').disabled = false;
  $('#copy-passwords').dataset.values = passwords.join('\n');
  const lastTwo = count % 100;
  const last = count % 10;
  const word = last === 1 && lastTwo !== 11 ? 'пароль' : [2, 3, 4].includes(last) && (lastTwo < 12 || lastTwo > 14) ? 'пароля' : 'паролей';
  const lengthLabel = style === 'complex' ? ` · ${length} символов` : '';
  $('#password-status').textContent = `${count} ${word}${lengthLabel}`;
});

$('#password-results').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const input = button.parentElement.querySelector('input');
  if (button.dataset.action === 'reveal') {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.setAttribute('aria-label', show ? 'Скрыть пароль' : 'Показать пароль');
    button.title = show ? 'Скрыть пароль' : 'Показать пароль';
  } else if (button.dataset.action === 'copy') {
    copyText(input.value, $('#password-status'));
  }
});

async function copyText(text, status) {
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = 'Скопировано';
    window.setTimeout(() => { status.textContent = 'Готово'; }, 1400);
  } catch {
    status.textContent = 'Не удалось скопировать';
  }
}
$('#copy-passwords').addEventListener('click', () => {
  const value = $('#copy-passwords').dataset.values;
  if (value) copyText(value, $('#password-status'));
});

const nicknameCategories = {
  gaming: { first: ['Shadow','Swift','Pixel','Frost','Neon','Brave','Lucky','Silent','Wild','Cosmic'], last: ['Fox','Knight','Raven','Panda','Tiger','Comet','Ninja','Wizard','Falcon','Rider'] },
  cute: { first: ['Tiny','Sleepy','Honey','Happy','Mochi','Sunny','Peachy','Bubbly','Merry','Soft'], last: ['Bunny','Kitten','Mochi','Peach','Puff','Cookie','Panda','Berry','Duck','Bean'] },
  animals: { first: ['Arctic','Clever','Rusty','Fluffy','Swift','Little','Golden','Misty','Brave','Curious'], last: ['Fox','Otter','Panda','Tiger','Wolf','Koala','Robin','Lynx','Badger','Seal'] },
  space: { first: ['Lunar','Nova','Orbit','Starry','Cosmic','Solar','Astro','Comet','Stellar','Meteor'], last: ['Rider','Spark','Voyager','Fox','Pilot','Drifter','Panda','Beacon','Dreamer','Rover'] },
  nature: { first: ['Mossy','River','Wild','Pine','Cedar','Misty','Sunny','Coral','Fern','Breezy'], last: ['Runner','Stone','Willow','Fox','Meadow','Brook','Panda','Grove','Petal','Trail'] },
};

$('#generate-nicknames').addEventListener('click', () => {
  const error = $('#nickname-error');
  error.hidden = true;
  const count = Number($('#nickname-count').value);
  if (!Number.isInteger(count) || count < 1 || count > 50) {
    error.textContent = 'Количество никнеймов должно быть от 1 до 50.';
    error.hidden = false;
    return;
  }
  const category = $('#nickname-category').value;
  const categories = category === 'all' ? Object.values(nicknameCategories) : [nicknameCategories[category]];
  const pairs = [];
  for (const group of categories) {
    for (const first of group.first) for (const last of group.last) pairs.push(first + last);
  }
  secureShuffle(pairs);
  const addNumbers = $('#nickname-numbers').checked;
  const results = pairs.slice(0, count).map((name) => addNumbers ? `${name}${String(secureBigIntBelow(1000n)).padStart(3, '0')}` : name);
  const container = $('#nickname-results');
  container.replaceChildren(...results.map((name, index) => {
    const row = document.createElement('div');
    row.className = 'password-item';
    const input = document.createElement('input');
    input.type = 'text'; input.value = name; input.readOnly = true;
    input.setAttribute('aria-label', `Никнейм ${index + 1}`);
    const copy = document.createElement('button');
    copy.className = 'icon-button'; copy.type = 'button'; copy.dataset.action = 'copy';
    copy.setAttribute('aria-label', 'Скопировать никнейм'); copy.title = 'Скопировать'; copy.textContent = '▢';
    row.append(input, copy);
    return row;
  }));
  $('#nickname-status').textContent = `${count} вариантов`;
  $('#copy-nicknames').disabled = false;
  $('#copy-nicknames').dataset.values = results.join('\n');
});

$('#nickname-results').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action="copy"]');
  if (button) copyText(button.parentElement.querySelector('input').value, $('#nickname-status'));
});
$('#copy-nicknames').addEventListener('click', () => {
  const value = $('#copy-nicknames').dataset.values;
  if (value) copyText(value, $('#nickname-status'));
});

$('#generate-numbers').addEventListener('click', () => {
  const error = $('#number-error');
  error.hidden = true;
  const minText = $('#number-min').value.trim();
  const maxText = $('#number-max').value.trim();
  const count = Number($('#number-count').value);
  if (!/^-?\d+$/.test(minText) || !/^-?\d+$/.test(maxText)) {
    error.textContent = 'Введите целые числа в обоих полях.';
    error.hidden = false;
    return;
  }
  const min = BigInt(minText);
  const max = BigInt(maxText);
  if (min > max) {
    error.textContent = 'Число «От» должно быть меньше или равно числу «До».';
    error.hidden = false;
    return;
  }
  if (min < BigInt(Number.MIN_SAFE_INTEGER) || max > BigInt(Number.MAX_SAFE_INTEGER)) {
    error.textContent = 'Используйте числа от −9 007 199 254 740 991 до 9 007 199 254 740 991.';
    error.hidden = false;
    return;
  }
  if (!Number.isInteger(count) || count < 1 || count > 100) {
    error.textContent = 'Количество должно быть от 1 до 100.';
    error.hidden = false;
    return;
  }
  const span = max - min + 1n;
  const unique = $('#unique-numbers').checked;
  if (unique && BigInt(count) > span) {
    error.textContent = 'В диапазоне недостаточно чисел для такого количества без повторений.';
    error.hidden = false;
    return;
  }
  const output = [];
  if (unique && span <= 100000n) {
    const pool = [];
    for (let n = min; n <= max; n++) pool.push(n);
    secureShuffle(pool);
    output.push(...pool.slice(0, count).map(String));
  } else if (unique) {
    const seen = new Set();
    while (output.length < count) {
      const candidate = (min + secureBigIntBelow(span)).toString();
      if (!seen.has(candidate)) { seen.add(candidate); output.push(candidate); }
    }
  } else {
    for (let i = 0; i < count; i++) output.push((min + secureBigIntBelow(span)).toString());
  }
  const container = $('#number-results');
  container.replaceChildren(...output.map((value) => {
    const chip = document.createElement('span');
    chip.className = 'number-chip';
    chip.textContent = value;
    return chip;
  }));
  $('#number-status').textContent = `${output.length} ${output.length === 1 ? 'число' : 'чисел'}`;
  $('#copy-numbers').disabled = false;
  $('#copy-numbers').dataset.values = output.join(', ');
});

$('#copy-numbers').addEventListener('click', () => {
  const value = $('#copy-numbers').dataset.values;
  if (value) copyText(value, $('#number-status'));
});
