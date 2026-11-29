const $ = (selector) => document.querySelector(selector);
const passwordPanel = $('#password-panel');
const numbersPanel = $('#numbers-panel');
const nicknamesPanel = $('#nicknames-panel');
const lampPanel = $('#lamp-panel');
const mainMenu = $('#main-menu');

function showView(view) {
  mainMenu.hidden = view !== 'home';
  passwordPanel.hidden = view !== 'password';
  numbersPanel.hidden = view !== 'numbers';
  nicknamesPanel.hidden = view !== 'nicknames';
  lampPanel.hidden = view !== 'lamp';
  $('#menu-button').hidden = view === 'home';
}
$('#home-button').addEventListener('click', () => showView('home'));
$('#menu-button').addEventListener('click', () => showView('home'));
$('#open-password').addEventListener('click', () => showView('password'));
$('#open-numbers').addEventListener('click', () => showView('numbers'));
$('#open-nicknames').addEventListener('click', () => showView('nicknames'));
$('#open-lamp').addEventListener('click', () => showView('lamp'));

const CAN_FUEL_SECONDS = 100;
const GENERATOR_CAPACITY = 100;
const CAN_PRICE = 50;
let generatorFuel = CAN_FUEL_SECONDS;
let canisterFuel = 0;
let gameCash = CAN_PRICE;
let generatorRunning = false;
let soundEnabled = false;
let gameAudio;
let canisterPouring = false;
let refuelProgress = null;

function updateGame() {
  if (generatorFuel <= 0) generatorRunning = false;
  const lightOn = generatorRunning && generatorFuel > 0;
  $('#cash-display').textContent = `$${gameCash}`;
  const fuelPercent = refuelProgress === null ? Math.ceil(generatorFuel / GENERATOR_CAPACITY * 100) : refuelProgress;
  $('#fuel-display').textContent = `${fuelPercent}%`;
  $('#fuel-bar').style.width = `${fuelPercent}%`;
  $('#machine-stage').classList.toggle('is-running', generatorRunning);
  $('#machine-stage').classList.toggle('lamp-on', lightOn);
  $('#fuel-inlet-target').classList.toggle('is-ready', canisterFuel > 0 && generatorFuel < GENERATOR_CAPACITY);
  $('#generator-button').setAttribute('aria-pressed', String(generatorRunning));
  $('#generator-button').setAttribute('aria-label', generatorRunning ? 'Остановить генератор' : 'Запустить генератор');
  $('#lamp-status').textContent = canisterPouring
    ? `Заправка: ${refuelProgress}%`
    : lightOn
    ? 'Генератор работает · провод питает лампочку'
    : generatorFuel <= 0 ? 'Бензин закончился · перетащи канистру к жёлтой лейке' : 'Нажми на генератор, чтобы запустить его';
  $('#canister-label').textContent = canisterFuel >= CAN_FUEL_SECONDS ? 'Полная' : canisterFuel > 0 ? `${Math.ceil(canisterFuel / CAN_FUEL_SECONDS * 100)}%` : 'Пустая';
  $('#canister-drag').classList.toggle('has-fuel', canisterFuel > 0);
  $('#canister-drag').classList.toggle('is-full', canisterFuel >= CAN_FUEL_SECONDS);
  $('#canister-drag').style.setProperty('--canister-fill', String(canisterFuel / CAN_FUEL_SECONDS));
  $('#fill-canister').disabled = canisterFuel >= CAN_FUEL_SECONDS;
  $('#fill-canister').textContent = canisterFuel >= CAN_FUEL_SECONDS
    ? 'Канистра уже полная'
    : canisterFuel > 0 ? `Долить канистру · $${CAN_PRICE}` : `Заполнить канистру · $${CAN_PRICE}`;
  $('#canister-hint').textContent = canisterPouring
    ? `Заправка генератора: ${refuelProgress}%`
    : canisterFuel > 0
    ? generatorFuel < GENERATOR_CAPACITY ? `В канистре ${Math.ceil(canisterFuel / CAN_FUEL_SECONDS * 100)}%. Перетащи её к лейке: в бак перейдёт только недостающий бензин.` : 'Бак полный. Канистру можно оставить рядом — она начнёт заправлять, когда появится место.'
    : gameCash >= CAN_PRICE ? 'Канистра пустая. Нажми кнопку, чтобы купить бензин за $50.' : `Не хватает $${CAN_PRICE - gameCash}. Используй отдельный кликер.`;
}

function playGameSound(frequency = 180) {
  if (!soundEnabled) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  gameAudio ??= new AudioContextClass();
  if (gameAudio.state === 'suspended') gameAudio.resume();
  const oscillator = gameAudio.createOscillator();
  const volume = gameAudio.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(frequency, gameAudio.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(60, frequency / 2), gameAudio.currentTime + 0.12);
  volume.gain.setValueAtTime(0.06, gameAudio.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.001, gameAudio.currentTime + 0.13);
  oscillator.connect(volume);
  volume.connect(gameAudio.destination);
  oscillator.start();
  oscillator.stop(gameAudio.currentTime + 0.14);
}

function bump(element, animationClass) {
  element.classList.remove(animationClass);
  void element.offsetWidth;
  element.classList.add(animationClass);
  window.setTimeout(() => element.classList.remove(animationClass), 450);
}

$('#generator-button').addEventListener('click', () => {
  if (generatorRunning) {
    generatorRunning = false;
  } else if (generatorFuel > 0) {
    generatorRunning = true;
  } else {
    $('#lamp-status').textContent = 'Нет бензина · сначала заправь канистру и поднеси к генератору';
    return;
  }
  bump($('#generator-button'), 'tap-bounce');
  playGameSound(generatorRunning ? 145 : 110);
  updateGame();
});

$('#clicker-button').addEventListener('click', () => {
  gameCash += 1;
  $('#cash-display').textContent = `$${gameCash}`;
  bump($('#clicker-button'), 'tap-bounce');
  playGameSound(260);
  updateGame();
});

function canisterIsAtFuelInlet() {
  const can = $('#canister-drag').getBoundingClientRect();
  const inlet = $('#fuel-inlet-target').getBoundingClientRect();
  const gapX = Math.max(inlet.left - can.right, can.left - inlet.right, 0);
  const gapY = Math.max(inlet.top - can.bottom, can.top - inlet.bottom, 0);
  return gapX < 35 && gapY < 42;
}

function pourCanister() {
  if (canisterPouring) return;
  if (canisterFuel <= 0) {
    $('#canister-hint').textContent = 'Канистра пустая. Нажми «Заполнить канистру».';
    return;
  }
  if (generatorFuel >= GENERATOR_CAPACITY) {
    $('#canister-hint').textContent = 'Бак полный. Используй канистру, когда появится свободное место.';
    return;
  }
  const pourAmount = Math.min(canisterFuel, GENERATOR_CAPACITY - generatorFuel);
  if (pourAmount <= 0) return;
  canisterPouring = true;
  refuelProgress = generatorFuel;
  $('#canister-drag').classList.add('is-pouring');
  playGameSound(390);
  let poured = 0;
  const stepDelay = Math.max(16, Math.min(50, Math.ceil(1600 / pourAmount)));
  const fillTimer = window.setInterval(() => {
    generatorFuel += 1;
    canisterFuel -= 1;
    poured += 1;
    refuelProgress = generatorFuel;
    updateGame();
    if (poured >= pourAmount || generatorFuel >= GENERATOR_CAPACITY || canisterFuel <= 0) {
      window.clearInterval(fillTimer);
      refuelProgress = null;
      canisterPouring = false;
      $('#canister-drag').classList.remove('is-pouring');
      updateGame();
    }
  }, stepDelay);
}

$('#fill-canister').addEventListener('click', () => {
  if (canisterFuel >= CAN_FUEL_SECONDS) return;
  if (gameCash < CAN_PRICE) {
    $('#canister-hint').textContent = `Нужно $${CAN_PRICE - gameCash} ещё. Нажимай отдельный кликер, чтобы заработать.`;
    return;
  }
  gameCash -= CAN_PRICE;
  canisterFuel = CAN_FUEL_SECONDS;
  playGameSound(430);
  updateGame();
  if (canisterIsAtFuelInlet()) pourCanister();
});

const canister = $('#canister-drag');
let canisterDrag = null;
canister.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  const scene = $('#machine-stage').getBoundingClientRect();
  canisterDrag = { pointerX: event.clientX, pointerY: event.clientY, left: canister.offsetLeft, top: canister.offsetTop, scene };
  canister.setPointerCapture(event.pointerId);
  canister.classList.add('is-dragging');
  event.preventDefault();
});
canister.addEventListener('pointermove', (event) => {
  if (!canisterDrag) return;
  const maxLeft = $('#machine-stage').clientWidth - canister.offsetWidth;
  const maxTop = $('#machine-stage').clientHeight - canister.offsetHeight;
  const left = Math.max(0, Math.min(maxLeft, canisterDrag.left + event.clientX - canisterDrag.pointerX));
  const top = Math.max(0, Math.min(maxTop, canisterDrag.top + event.clientY - canisterDrag.pointerY));
  canister.style.left = `${left / $('#machine-stage').clientWidth * 100}%`;
  canister.style.top = `${top / $('#machine-stage').clientHeight * 100}%`;
  const atInlet = canisterIsAtFuelInlet();
  canister.classList.toggle('is-near', atInlet);
  $('#fuel-inlet-target').classList.toggle('is-targeted', atInlet && canisterFuel > 0 && generatorFuel < GENERATOR_CAPACITY);
});
function finishCanisterDrag() {
  if (!canisterDrag) return;
  canisterDrag = null;
  canister.classList.remove('is-dragging');
  $('#fuel-inlet-target').classList.remove('is-targeted');
  if (canisterIsAtFuelInlet()) pourCanister();
}
canister.addEventListener('pointerup', finishCanisterDrag);
canister.addEventListener('pointercancel', finishCanisterDrag);
canister.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    if (canisterIsAtFuelInlet()) pourCanister();
  }
});

$('#sound-toggle').addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  $('#sound-toggle').setAttribute('aria-pressed', String(soundEnabled));
  $('#sound-toggle').textContent = soundEnabled ? '🔊 Звук включён' : '🔈 Звук выключен';
  if (soundEnabled) playGameSound(520);
});

window.setInterval(() => {
  if (!lampPanel.hidden && generatorRunning && generatorFuel > 0 && !canisterPouring) {
    generatorFuel = Math.max(0, generatorFuel - 1);
    updateGame();
    if (generatorFuel === 0) playGameSound(95);
    if (canisterFuel > 0 && canisterIsAtFuelInlet() && generatorFuel < GENERATOR_CAPACITY) pourCanister();
  }
}, 1000);
updateGame();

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
