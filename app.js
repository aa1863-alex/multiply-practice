'use strict';

const practice = document.getElementById('app').dataset.practice || 'multiply';
const isSquarePractice = practice === 'square';
const isPowerPractice = practice === 'powers';
const usesExponents = isSquarePractice || isPowerPractice;
const STORAGE_KEY = `${practice}-practice-settings`;
const POWER_LIMITS = { 2: 11, 3: 6, 4: 5, 5: 4, 6: 4, 7: 3, 8: 3, 9: 3 };
const SINGLE_DIGIT_BASES = Object.keys(POWER_LIMITS).map(Number);
const POWER_VALUES = [...new Set(SINGLE_DIGIT_BASES.flatMap(
  (base) => powerExponents(base).map((exponent) => base ** exponent),
))];
const SQUARE_MIN = 11;
const SQUARE_RANGE_SIZE = 5;
const NEXT_DELAY_MS = 1000;
const REVEAL_DELAY_MS = 3000;

const el = {
  settingsScreen: document.getElementById('screen-settings'),
  reviewScreen: document.getElementById('screen-review'),
  quizScreen: document.getElementById('screen-quiz'),
  doneScreen: document.getElementById('screen-done'),

  multiplierGrid: document.getElementById('multiplier-grid'),
  squareRanges: Array.from(document.querySelectorAll('input[name="square-range"]')),
  questionCountInput: document.getElementById('question-count'),
  countModeButtons: document.querySelectorAll('.count-mode-btn'),
  directionButtons: document.querySelectorAll('[data-direction]'),
  allCountLabel: document.getElementById('all-count-label'),
  modeButtons: document.querySelectorAll('.mode-btn[data-mode]'),
  settingsError: document.getElementById('settings-error'),
  startBtn: document.getElementById('start-btn'),
  timeLimitEnabled: document.getElementById('time-limit-enabled'),
  timeLimitSeconds: document.getElementById('time-limit-seconds'),
  soundEnabled: document.getElementById('sound-enabled'),

  reviewTables: document.getElementById('review-tables'),
  reviewHomeBtn: document.getElementById('review-home-btn'),
  readyBtn: document.getElementById('ready-btn'),

  quizHomeBtn: document.getElementById('quiz-home-btn'),
  progressLabel: document.getElementById('progress-label'),
  questionLabel: document.getElementById('question-label'),
  timerLabel: document.getElementById('timer-label'),
  feedback: document.getElementById('feedback'),

  keypadArea: document.getElementById('keypad-area'),
  keypadDisplay: document.getElementById('keypad-display'),
  keypadGrid: document.getElementById('keypad-grid'),
  keypadConfirm: document.getElementById('keypad-confirm'),

  choiceArea: document.getElementById('choice-area'),
  choiceGrid: document.getElementById('choice-grid'),

  scoreLabel: document.getElementById('score-label'),
  wrongReview: document.getElementById('wrong-review'),
  statsLabel: document.getElementById('stats-label'),
  restartBtn: document.getElementById('restart-btn'),
};

let settings = {
  multipliers: isPowerPractice ? SINGLE_DIGIT_BASES.slice() : [],
  questionCount: 10,
  questionCountMode: isSquarePractice ? 'all' : 'custom',
  mode: 'keypad',
  timeLimitEnabled: false,
  timeLimitSeconds: 10,
  soundEnabled: true,
};
if (usesExponents) settings.direction = 'mixed';
if (isSquarePractice) settings.squareRanges = [SQUARE_MIN];

let quiz = null; // built when practice starts

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isSquarePractice) {
        loadSquareRanges(parsed);
      } else if (Array.isArray(parsed.multipliers)) {
        settings.multipliers = isPowerPractice
          ? SINGLE_DIGIT_BASES.filter((base) => parsed.multipliers.includes(base))
          : parsed.multipliers;
      }
      if (Number.isInteger(parsed.questionCount)) settings.questionCount = parsed.questionCount;
      if (parsed.questionCountMode === 'custom' || parsed.questionCountMode === 'all') {
        settings.questionCountMode = parsed.questionCountMode;
      }
      if (parsed.mode === 'keypad' || parsed.mode === 'choice') settings.mode = parsed.mode;
      if (typeof parsed.timeLimitEnabled === 'boolean') settings.timeLimitEnabled = parsed.timeLimitEnabled;
      if (Number.isInteger(parsed.timeLimitSeconds)) settings.timeLimitSeconds = parsed.timeLimitSeconds;
      if (typeof parsed.soundEnabled === 'boolean') settings.soundEnabled = parsed.soundEnabled;
      if (usesExponents &&
          Array.from(el.directionButtons).some((btn) => btn.dataset.direction === parsed.direction)) {
        settings.direction = parsed.direction;
      }
    }
  } catch (e) {
    // ignore corrupt storage
  }
}

function loadSquareRanges(saved) {
  const available = el.squareRanges.map((input) => Number(input.value));
  if (Array.isArray(saved.squareRanges)) {
    const selected = available.filter((start) => saved.squareRanges.includes(start));
    if (selected.length > 0) {
      settings.squareRanges = selected;
      return;
    }
  }
  if (available.includes(saved.squareRange)) {
    settings.squareRanges = [saved.squareRange];
    return;
  }

  if (!Array.isArray(saved.multipliers) || saved.multipliers.length === 0) return;
  const previousRange = available.find((start) => saved.multipliers.every(
    (base) => Number.isInteger(base) && base >= start && base < start + SQUARE_RANGE_SIZE,
  ));
  if (previousRange !== undefined) settings.squareRanges = [previousRange];
}

function squareRangeBases(start) {
  return Array.from({ length: SQUARE_RANGE_SIZE }, (_, index) => start + index);
}

function squareBases() {
  return settings.squareRanges.flatMap(squareRangeBases);
}

function saveSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Practice is still available when browser storage is disabled.
  }
}

function showScreen(name) {
  el.settingsScreen.hidden = name !== 'settings';
  el.reviewScreen.hidden = name !== 'review';
  el.quizScreen.hidden = name !== 'quiz';
  el.doneScreen.hidden = name !== 'done';
}

function goHome() {
  clearAttemptTimer();
  if (quiz) clearTimeout(quiz.advanceId);
  showScreen('settings');
}

// ---------- Settings screen ----------

function renderMultiplierGrid() {
  el.multiplierGrid.innerHTML = '';
  for (const n of SINGLE_DIGIT_BASES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = String(n);
    if (isPowerPractice) {
      const range = document.createElement('small');
      range.textContent = `1～${POWER_LIMITS[n]} 次方`;
      btn.appendChild(range);
    }
    btn.dataset.value = String(n);
    const selected = settings.multipliers.includes(n);
    btn.classList.toggle('selected', selected);
    btn.setAttribute('aria-pressed', String(selected));
    btn.addEventListener('click', () => {
      const idx = settings.multipliers.indexOf(n);
      if (idx === -1) settings.multipliers.push(n);
      else settings.multipliers.splice(idx, 1);
      btn.classList.toggle('selected', idx === -1);
      btn.setAttribute('aria-pressed', String(idx === -1));
      el.settingsError.hidden = true;
      updateAllCountLabel();
    });
    el.multiplierGrid.appendChild(btn);
  }
}

function renderSquareRanges() {
  el.squareRanges.forEach((input) => {
    input.checked = settings.squareRanges.includes(Number(input.value));
    input.addEventListener('change', () => {
      settings.squareRanges = el.squareRanges.filter((range) => range.checked).map((range) => Number(range.value));
      el.settingsError.hidden = true;
      updateAllCountLabel();
    });
  });
}

function renderModeButtons() {
  el.modeButtons.forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.mode === settings.mode);
    btn.addEventListener('click', () => {
      settings.mode = btn.dataset.mode;
      el.modeButtons.forEach((b) => b.classList.toggle('selected', b === btn));
    });
  });
}

function renderCountModeButtons() {
  el.countModeButtons.forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.countMode === settings.questionCountMode);
    btn.addEventListener('click', () => {
      settings.questionCountMode = btn.dataset.countMode;
      el.countModeButtons.forEach((b) => b.classList.toggle('selected', b === btn));
      applyCountModeUI();
    });
  });
}

function renderDirectionButtons() {
  function updateSelection() {
    el.directionButtons.forEach((btn) => {
      const selected = btn.dataset.direction === settings.direction;
      btn.classList.toggle('selected', selected);
      btn.setAttribute('aria-pressed', String(selected));
    });
  }

  updateSelection();
  el.directionButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      settings.direction = btn.dataset.direction;
      updateSelection();
      updateAllCountLabel();
    });
  });
}

function applyCountModeUI() {
  const isAll = settings.questionCountMode === 'all';
  el.questionCountInput.hidden = isAll;
  el.allCountLabel.hidden = !isAll;
  if (isAll) updateAllCountLabel();
}

function updateAllCountLabel() {
  el.allCountLabel.textContent = `全部題目共 ${buildPool().length} 題`;
}

el.timeLimitEnabled.addEventListener('change', () => {
  el.timeLimitSeconds.disabled = !el.timeLimitEnabled.checked;
});

el.startBtn.addEventListener('click', () => {
  const count = parseInt(el.questionCountInput.value, 10);
  settings.questionCount = Number.isFinite(count) && count > 0 ? count : 10;

  settings.timeLimitEnabled = el.timeLimitEnabled.checked;
  const seconds = parseInt(el.timeLimitSeconds.value, 10);
  settings.timeLimitSeconds = Number.isFinite(seconds) && seconds > 0 ? seconds : 10;

  settings.soundEnabled = el.soundEnabled.checked;

  const selectedCount = isSquarePractice ? settings.squareRanges.length : settings.multipliers.length;
  if (selectedCount === 0) {
    el.settingsError.hidden = false;
    return;
  }

  saveSettings();
  showReview();
});

el.restartBtn.addEventListener('click', () => {
  showScreen('settings');
});

el.reviewHomeBtn.addEventListener('click', goHome);
el.quizHomeBtn.addEventListener('click', goHome);

// ---------- Review screen ----------

function showReview() {
  el.reviewTables.innerHTML = '';
  if (isSquarePractice) {
    const list = document.createElement('ul');
    list.className = 'square-review';
    for (const base of squareBases()) {
      const item = document.createElement('li');
      item.className = 'review-card';
      item.innerHTML = `${base}<sup>2</sup> = ${base ** 2}`;
      list.appendChild(item);
    }
    el.reviewTables.appendChild(list);
    showScreen('review');
    return;
  }

  const sorted = settings.multipliers.slice().sort((a, b) => a - b);
  const density = sorted.length <= 2 ? 'density-1' : sorted.length <= 4 ? 'density-2' : 'density-3';
  el.reviewTables.className = `review-tables ${density}`;

  sorted.forEach((a) => {
    const card = document.createElement('div');
    card.className = 'review-card';

    const heading = document.createElement('h3');
    heading.textContent = isPowerPractice ? `${a} 的次方` : `${a} 的乘法表`;
    card.appendChild(heading);

    const list = document.createElement('ul');
    const factors = isPowerPractice ? powerExponents(a) : SINGLE_DIGIT_BASES;
    for (const b of factors) {
      const li = document.createElement('li');
      if (isPowerPractice) {
        li.innerHTML = questionMarkup({ a, b }, a ** b);
      } else {
        li.textContent = `${a} × ${b} = ${a * b}`;
      }
      list.appendChild(li);
    }
    card.appendChild(list);

    el.reviewTables.appendChild(card);
  });

  showScreen('review');
}

el.readyBtn.addEventListener('click', () => {
  startPractice();
});

// ---------- Question pool ----------

function powerExponents(base) {
  return Array.from({ length: POWER_LIMITS[base] }, (_, index) => index + 1);
}

function buildPool() {
  const pool = [];
  const bases = isSquarePractice ? squareBases() : settings.multipliers;
  for (const a of bases) {
    if (!usesExponents) {
      for (const b of SINGLE_DIGIT_BASES) pool.push({ a, b, answer: a * b });
      continue;
    }

    const exponents = isSquarePractice ? [2] : powerExponents(a);
    for (const b of exponents) {
      const value = a ** b;
      if (settings.direction !== 'reverse') pool.push({ a, b, value, answer: value });
      if (settings.direction !== 'forward') pool.push({ a, b, value, reverse: true, answer: a });
    }
  }
  return pool;
}

function questionMarkup(q, answer = '?') {
  if (!usesExponents) return `${q.a} × ${q.b} = ${answer}`;
  if (q.reverse) return `${q.value} = ${answer}<sup>${q.b}</sup>`;
  return `${q.a}<sup>${q.b}</sup> = ${answer}`;
}

function sampleWithReplacement(pool, count) {
  const result = [];
  for (let i = 0; i < count; i++) {
    result.push(pool[Math.floor(Math.random() * pool.length)]);
  }
  return result;
}

function shuffleArray(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ---------- Practice flow ----------

function startPractice() {
  const pool = buildPool();
  const roundQuestions = settings.questionCountMode === 'all'
    ? shuffleArray(pool)
    : sampleWithReplacement(pool, settings.questionCount);
  quiz = {
    pool,
    round: 1,
    roundQuestions,
    index: 0,
    attempt: 1,
    wrongThisRound: [],
    correctThisRound: [],
    everWrong: new Map(),
    stats: { totalAsked: 0, totalFirstTryCorrect: 0 },
    timerId: null,
    advanceId: null,
    timeLeft: 0,
  };
  showScreen('quiz');
  renderQuestion();
}

function currentQuestion() {
  return quiz.roundQuestions[quiz.index];
}

function renderQuestion() {
  quiz.attempt = 1;
  el.feedback.hidden = true;
  el.feedback.className = 'feedback';

  el.progressLabel.textContent =
    `第 ${quiz.index + 1} 題 / ${quiz.roundQuestions.length} 題（第 ${quiz.round} 輪）`;

  const q = currentQuestion();
  if (usesExponents) {
    el.questionLabel.innerHTML = questionMarkup(q);
  } else {
    el.questionLabel.textContent = questionMarkup(q);
  }

  if (settings.mode === 'keypad') {
    el.keypadArea.hidden = false;
    el.choiceArea.hidden = true;
    renderKeypad();
  } else {
    el.keypadArea.hidden = true;
    el.choiceArea.hidden = false;
    renderChoices(q);
  }

  startAttemptTimer();
  fitQuizScreen();
}

// ---------- Shrink-to-fit (e.g. iPad landscape) ----------

function fitQuizScreen() {
  if (el.quizScreen.hidden) return;
  el.quizScreen.style.zoom = 1;
  const available = window.innerHeight - 56;
  const natural = el.quizScreen.scrollHeight;
  if (natural > available) {
    el.quizScreen.style.zoom = Math.max(0.5, available / natural);
  }
}

window.addEventListener('resize', fitQuizScreen);
window.addEventListener('orientationchange', fitQuizScreen);

// ---------- Per-attempt countdown ----------

function startAttemptTimer() {
  clearAttemptTimer();

  if (!settings.timeLimitEnabled) {
    el.timerLabel.hidden = true;
    return;
  }

  quiz.timeLeft = settings.timeLimitSeconds;
  el.timerLabel.hidden = false;
  updateTimerLabel();

  quiz.timerId = setInterval(() => {
    quiz.timeLeft -= 1;
    updateTimerLabel();
    if (quiz.timeLeft <= 0) {
      clearAttemptTimer();
      submitAnswer(null);
    }
  }, 1000);
}

function clearAttemptTimer() {
  if (quiz && quiz.timerId) {
    clearInterval(quiz.timerId);
    quiz.timerId = null;
  }
}

function updateTimerLabel() {
  el.timerLabel.textContent = `剩餘時間：${quiz.timeLeft} 秒`;
  el.timerLabel.classList.toggle('timer-low', quiz.timeLeft <= 3);
}

// ---------- Keypad mode ----------

let keypadBuffer = '';

function renderKeypad() {
  keypadBuffer = '';
  el.keypadDisplay.textContent = ' ';
  el.keypadGrid.innerHTML = '';

  for (let d = 1; d <= 9; d++) {
    el.keypadGrid.appendChild(makeKeypadDigitButton(d));
  }
  el.keypadGrid.appendChild(makeKeypadDigitButton(0));

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.textContent = '清除';
  clearBtn.className = 'keypad-clear-btn';
  clearBtn.addEventListener('click', () => {
    keypadBuffer = '';
    el.keypadDisplay.textContent = ' ';
  });
  el.keypadGrid.appendChild(clearBtn);

  setKeypadEnabled(true);
}

function makeKeypadDigitButton(d) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = String(d);
  btn.addEventListener('click', () => {
    const q = currentQuestion();
    const digitLimit = isPowerPractice && !q.reverse ? 4 : Math.max(2, String(q.answer).length);
    if (keypadBuffer.length >= digitLimit) return;
    keypadBuffer += String(d);
    el.keypadDisplay.textContent = keypadBuffer;
  });
  return btn;
}

function setKeypadEnabled(enabled) {
  el.keypadGrid.querySelectorAll('button').forEach((b) => (b.disabled = !enabled));
  el.keypadConfirm.disabled = !enabled;
}

el.keypadConfirm.addEventListener('click', () => {
  if (keypadBuffer === '') return;
  submitAnswer(parseInt(keypadBuffer, 10));
});

// ---------- Choice mode ----------

function makeChoices(q) {
  if (isSquarePractice) {
    const start = SQUARE_MIN + Math.floor((q.a - SQUARE_MIN) / SQUARE_RANGE_SIZE) * SQUARE_RANGE_SIZE;
    const otherBases = squareRangeBases(start).filter((base) => base !== q.a);
    const distractors = shuffleArray(otherBases).slice(0, 3);
    return shuffleArray([q.a, ...distractors].map((base) => q.reverse ? base : base ** 2));
  }

  if (isPowerPractice) {
    const candidates = q.reverse ? SINGLE_DIGIT_BASES : POWER_VALUES;
    const nearby = candidates.filter((value) => value !== q.answer)
      .sort((a, b) => Math.abs(a - q.answer) - Math.abs(b - q.answer))
      .slice(0, 5);
    return shuffleArray([q.answer, ...shuffleArray(nearby).slice(0, 3)]);
  }

  const options = new Set([q.answer]);
  while (options.size < 4) {
    const offset = Math.floor(Math.random() * 20) - 10; // -10..9
    const candidate = q.answer + offset;
    if (candidate > 0 && candidate !== q.answer) options.add(candidate);
  }
  return shuffleArray(Array.from(options));
}

function renderChoices(q) {
  el.choiceGrid.innerHTML = '';
  makeChoices(q).forEach((value) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = String(value);
    btn.addEventListener('click', () => submitAnswer(value));
    el.choiceGrid.appendChild(btn);
  });
  setChoicesEnabled(true);
}

function setChoicesEnabled(enabled) {
  el.choiceGrid.querySelectorAll('button').forEach((b) => (b.disabled = !enabled));
}

// ---------- Sound effects ----------

let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function playTone(freq, duration, type, startDelay) {
  const ctx = getAudioCtx();
  const startTime = ctx.currentTime + (startDelay || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.15, startTime);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration);
}

function playSound(correct) {
  if (!settings.soundEnabled) return;
  if (correct) {
    playTone(880, 0.12, 'sine', 0);
    playTone(1320, 0.15, 'sine', 0.1);
  } else {
    playTone(220, 0.25, 'sawtooth', 0);
  }
}

// ---------- Answer handling ----------

function submitAnswer(value) {
  clearAttemptTimer();

  const q = currentQuestion();
  const isTimeout = value === null;
  const isCorrect = !isTimeout && value === q.answer;

  if (isCorrect) {
    showFeedback(true, quiz.attempt === 1 ? '答對了！' : '這次對了！');
    showAnswerInQuestion(q, 'reveal-correct');
    disableInputs();
    resolveQuestion(quiz.attempt === 1, q);
    quiz.advanceId = setTimeout(advance, NEXT_DELAY_MS);
    return;
  }

  if (quiz.attempt === 1) {
    quiz.attempt = 2;
    showFeedback(false, isTimeout ? '時間到，再試一次！' : '答錯了，再試一次！');
    if (settings.mode === 'keypad') {
      keypadBuffer = '';
      el.keypadDisplay.textContent = ' ';
    }
    startAttemptTimer();
    return;
  }

  el.feedback.hidden = true;
  playSound(false);
  if (settings.mode === 'keypad') {
    keypadBuffer = '';
    el.keypadDisplay.textContent = ' ';
  }
  showAnswerInQuestion(q, 'reveal-answer');
  disableInputs();
  resolveQuestion(false, q);
  quiz.advanceId = setTimeout(advance, REVEAL_DELAY_MS);
}

function showAnswerInQuestion(q, className) {
  const answer = `<span class="${className}">${q.answer}</span>`;
  el.questionLabel.innerHTML = questionMarkup(q, answer);
}

function showFeedback(correct, text) {
  el.feedback.hidden = false;
  el.feedback.textContent = text;
  el.feedback.className = 'feedback ' + (correct ? 'correct' : 'wrong');
  playSound(correct);
}

function disableInputs() {
  setKeypadEnabled(false);
  setChoicesEnabled(false);
}

function resolveQuestion(firstTryCorrect, q) {
  quiz.stats.totalAsked += 1;
  if (firstTryCorrect) {
    quiz.stats.totalFirstTryCorrect += 1;
    quiz.correctThisRound.push(q);
  } else {
    quiz.wrongThisRound.push(q);
    const key = `${q.a}-${q.b}-${Boolean(q.reverse)}`;
    quiz.everWrong.set(key, q);
  }
}

function advance() {
  quiz.advanceId = null;
  quiz.index += 1;
  if (quiz.index < quiz.roundQuestions.length) {
    renderQuestion();
  } else {
    endRound();
  }
}

function endRound() {
  if (quiz.wrongThisRound.length === 0) {
    showDone();
    return;
  }

  // next round doubles: N wrong questions -> 2N total (N wrong + N padding)
  const nextRound = quiz.wrongThisRound.slice();
  const padCount = nextRound.length;
  const padPool = quiz.correctThisRound.length > 0 ? quiz.correctThisRound : quiz.pool;
  nextRound.push(...sampleWithReplacement(padPool, padCount));

  quiz.round += 1;
  quiz.roundQuestions = nextRound;
  quiz.index = 0;
  quiz.wrongThisRound = [];
  quiz.correctThisRound = [];
  renderQuestion();
}

function showDone() {
  const { totalAsked, totalFirstTryCorrect } = quiz.stats;
  const score = totalAsked > 0 ? Math.round((totalFirstTryCorrect / totalAsked) * 100) : 100;
  el.scoreLabel.textContent = `${score} 分`;

  const wrongQuestions = Array.from(quiz.everWrong.values()).sort((x, y) => {
    return x.a - y.a || x.b - y.b || Number(Boolean(x.reverse)) - Number(Boolean(y.reverse));
  });
  if (wrongQuestions.length > 0) {
    el.wrongReview.hidden = false;
    const items = wrongQuestions.map((q) => `<li>${questionMarkup(q, q.answer)}</li>`).join('');
    el.wrongReview.innerHTML = `<h3>常錯的題目</h3><ul>${items}</ul>`;
  } else {
    el.wrongReview.hidden = true;
    el.wrongReview.innerHTML = '';
  }

  el.statsLabel.innerHTML = `
    總共練習了 ${quiz.round} 輪<br>
    總作答題數：${totalAsked} 題
  `;
  showScreen('done');
}

// ---------- Init ----------

loadSettings();
if (isSquarePractice) renderSquareRanges();
else renderMultiplierGrid();
renderModeButtons();
renderCountModeButtons();
renderDirectionButtons();
applyCountModeUI();
el.questionCountInput.value = settings.questionCount;
el.timeLimitEnabled.checked = settings.timeLimitEnabled;
el.timeLimitSeconds.value = settings.timeLimitSeconds;
el.timeLimitSeconds.disabled = !settings.timeLimitEnabled;
el.soundEnabled.checked = settings.soundEnabled;
showScreen('settings');
