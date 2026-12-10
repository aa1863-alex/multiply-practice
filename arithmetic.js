'use strict';

const groups = [
  ['連減的合併', '連續減去兩個數，就像分兩次付錢。先把兩筆金額加起來，也可以一次扣掉。', [
    ['150 − 42 − 58 = 150 − (42 + 58)', true, '先扣 42，再扣 58，一共扣 100，兩邊都等於 50。'],
    ['300 − 75 − 25 = 300 − (75 − 25)', false, '左邊共減去 100，得到 200。右邊只減去 50，得到 250。'],
    ['420 − 84 − 16 的答案和 420 − 100 一樣。', true, '84 + 16 = 100，兩種算法都得到 320。'],
    ['560 − 135 − 65 = 560 − (135 − 65)', false, '兩次共扣 135 + 65 = 200，得到 360。右邊只扣 70。'],
  ]],
  ['減法湊整補償', '把要減的數湊大時，會多減一些；多減多少，就加回多少。', [
    ['435 − 198 = 435 − 200 − 2', false, '減 200 多扣了 2，要加回 2。435 − 200 + 2 = 237。'],
    ['624 − 99 = 624 − 100 + 1', true, '先減 100 多減了 1，加回 1 就是 525。'],
    ['計算 518 − 297 時，可以先算 518 − 300，最後再加 3。', true, '300 比 297 多 3，多減的 3 要加回來，得到 221。'],
    ['740 − 395 = 740 − 400 − 5', false, '減 400 多減了 5，所以應算 740 − 400 + 5 = 345。'],
  ]],
  ['加法湊整補償', '把要加的數湊大時，會多加一些；多加多少，就扣回多少。', [
    ['298 + 145 = 300 + 145 + 2', false, '把 298 換成 300，已經多了 2。應算 300 + 145 − 2 = 443。'],
    ['367 + 199 = 367 + 200 − 1', true, '加 200 多加了 1，扣回 1 就是 566。'],
    ['496 + 230 = 500 + 230 − 4', true, '把 496 湊成 500 多了 4，最後扣回 4，得到 726。'],
    ['計算 185 + 297 時，可以先算 185 + 300，最後再加 3。', false, '加 300 已經多加了 3，最後應減去 3，得到 482。'],
  ]],
  ['括號前是減號', '先算括號裡的數，看看總共要扣多少。也可以分步想：少扣一部分，就相當於把那一部分加回來。', [
    ['200 − (65 − 25) = 200 − 65 − 25', false, '括號裡是 40，左邊只扣 40。先扣 65 時，必須加回 25。'],
    ['350 − (80 − 30) = 350 − 80 + 30', true, '實際只需減 50。先減 80，再加回 30，兩邊都是 300。'],
    ['180 − (45 + 35) = 180 − 45 + 35', false, '括號裡的 45 和 35 都要扣掉，應算 180 − 45 − 35 = 100。'],
    ['500 − (120 − 40) = 500 − 120 + 40', true, '實際只需扣 80。先扣 120，再加回 40，兩邊都是 420。'],
  ]],
];

const byId = id => document.getElementById(id);
const boxes = [];
const storageKey = 'arithmetic-concept-topics';
let saved;
try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
for (const [title] of groups) {
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = !Array.isArray(saved) || saved.includes(title);
  const label = document.createElement('label');
  label.append(box, title);
  byId('topics').append(label);
  boxes.push(box);
  box.addEventListener('change', updateCount);
}

function selectedGroups() {
  return groups.filter((group, index) => boxes[index].checked);
}

function updateCount() {
  const count = selectedGroups().reduce((sum, group) => sum + group[2].length, 0);
  byId('start').disabled = count === 0;
  byId('count').textContent = count ? '本次練習共 ' + count + ' 題' : '請至少選擇一個類別';
}

function screen(id) {
  document.querySelectorAll('.screen').forEach(el => { el.hidden = el.id !== id; });
  window.scrollTo(0, 0);
}

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

let questions, index, round, total, missed, firstMisses;
byId('start').onclick = () => {
  const selected = selectedGroups();
  try { localStorage.setItem(storageKey, JSON.stringify(selected.map(group => group[0]))); } catch {}
  byId('tips').replaceChildren();
  questions = [];
  for (const [title, tip, items] of selected) {
    const heading = document.createElement('h2');
    heading.textContent = title;
    const paragraph = document.createElement('p');
    paragraph.textContent = tip;
    byId('tips').append(heading, paragraph);
    for (const [statement, answer, reason] of items) questions.push({ title, statement, answer, reason });
  }
  shuffle(questions);
  total = questions.length;
  index = 0;
  round = 1;
  missed = [];
  firstMisses = [];
  screen('review');
};

function showQuestion() {
  const q = questions[index];
  byId('progress').textContent = '第 ' + round + ' 輪 · 第 ' + (index + 1) + ' / ' + questions.length + ' 題';
  byId('category').textContent = q.title;
  byId('statement').textContent = q.statement;
  byId('explanation').textContent = '';
  byId('yes').disabled = byId('no').disabled = false;
  byId('next').hidden = true;
  screen('quiz');
  byId('yes').focus();
}

function answer(value) {
  const q = questions[index];
  const correct = q.answer === value;
  if (!correct) missed.push(q);
  byId('yes').disabled = byId('no').disabled = true;
  byId('explanation').textContent = (correct ? '答對了！' : '答錯了。') + '這題是「' + (q.answer ? '是' : '非') + '」。' + q.reason;
  byId('next').textContent = index + 1 < questions.length ? '下一題' : missed.length ? '重練錯題' : '查看結果';
  byId('next').hidden = false;
  byId('next').focus();
}

function finish() {
  const score = total - firstMisses.length;
  byId('result').textContent = '首輪答對 ' + score + ' / ' + total + ' 題（' + Math.round(100 * score / total) + ' 分），共完成 ' + round + ' 輪。';
  const recap = byId('recap');
  recap.replaceChildren();
  recap.hidden = !firstMisses.length;
  if (firstMisses.length) {
    const heading = document.createElement('h2');
    heading.textContent = '錯題回顧';
    const list = document.createElement('ul');
    for (const q of firstMisses) {
      const item = document.createElement('li');
      item.textContent = q.statement + '　答案：' + (q.answer ? '是' : '非') + '。' + q.reason;
      list.append(item);
    }
    recap.append(heading, list);
  }
  screen('done');
}

byId('ready').onclick = showQuestion;
byId('yes').onclick = () => answer(true);
byId('no').onclick = () => answer(false);
byId('next').onclick = () => {
  index++;
  if (index < questions.length) return showQuestion();
  if (round === 1) firstMisses = missed.slice();
  if (!missed.length) return finish();
  questions = shuffle(missed);
  missed = [];
  index = 0;
  round++;
  showQuestion();
};
document.querySelectorAll('[data-back]').forEach(button => { button.onclick = () => screen('setup'); });
updateCount();
