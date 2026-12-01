import { SOURCE_HEADERS, TARGET_HEADERS, makeSample, transformSample } from './demo-core.mjs';

const inputTable = document.querySelector('#input-table');
const outputTable = document.querySelector('#output-table');
const caseButtons = [...document.querySelectorAll('[data-case]')];
const status = document.querySelector('#demo-status');
const badge = document.querySelector('#verification-badge');
const auditList = document.querySelector('#audit-list');
const errorList = document.querySelector('#error-list');
const verification = document.querySelector('.verification');
const outputPanel = document.querySelector('.output-panel');
const description = document.querySelector('#case-description');
let selectedCase = 'normal';
let sourceRows = makeSample(selectedCase);

function renderHeader(table, headers) {
  const row = document.createElement('tr');
  for (const header of headers) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = header;
    row.append(cell);
  }
  table.tHead.replaceChildren(row);
}

function renderRows(table, rows, headers, errors = []) {
  const rendered = rows.map((record, index) => {
    const row = document.createElement('tr');
    for (const header of headers) {
      const cell = document.createElement('td');
      const value = record[header];
      cell.textContent = value === '' ? '（空欄）' : value;
      const matchingError = errors.find(error => error.row === index + 1 && error.column === header);
      if (matchingError) {
        cell.dataset.error = 'true';
        cell.title = matchingError.message;
      }
      row.append(cell);
    }
    return row;
  });
  table.tBodies[0].replaceChildren(...rendered);
}

function renderPlaceholder(message) {
  const row = document.createElement('tr');
  const cell = document.createElement('td');
  cell.colSpan = TARGET_HEADERS.length;
  cell.className = 'empty-cell';
  cell.textContent = message;
  row.append(cell);
  outputTable.tBodies[0].replaceChildren(row);
}

function renderAudits(state, report) {
  const entries = state === 'complete' ? [
    ['元の値', 'ID・文字・空欄が一致'],
    ['列の並び', '指定した5列と一致'],
    ['件数と数量', `5行・数量合計${report.checks.outputQuantityTotal}で一致`],
    ['確認条件', '重複・必須項目の空欄なし'],
  ] : [
    ['元の値', '未確定'],
    ['列の並び', '未確定'],
    ['件数と数量', '未確定'],
    ['確認条件', state === 'hold' ? `${report.errors.length}か所の確認が必要` : '変換後に確認'],
  ];
  auditList.replaceChildren(...entries.map(([label, result], index) => {
    const item = document.createElement('li');
    item.dataset.state = state === 'complete' ? 'pass' : state === 'hold' && index === 3 ? 'hold' : 'pending';
    const title = document.createElement('strong');
    title.textContent = label;
    const content = document.createElement('span');
    content.textContent = result;
    item.append(title, content);
    return item;
  }));
}

function resetDemo(kind) {
  selectedCase = kind;
  sourceRows = makeSample(kind);
  caseButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.case === kind)));
  renderRows(inputTable, sourceRows, SOURCE_HEADERS);
  renderPlaceholder('変換すると、ここに結果が表示されます。');
  verification.dataset.state = 'pending';
  outputPanel.dataset.state = 'pending';
  badge.textContent = '変換前';
  errorList.hidden = true;
  errorList.replaceChildren();
  description.textContent = kind === 'normal' ? '5行の商品データを、指定した5列へ並べ替えます。' : '管理IDの重複と数量の空欄を含む例です。問題がある場合の表示を確認できます。';
  status.textContent = '「見本の列へ変換する」を押すと、結果と照合内容が表示されます。';
  renderAudits('pending');
}

function runDemo() {
  const report = transformSample(sourceRows);
  const state = report.ok ? 'complete' : 'hold';
  verification.dataset.state = state;
  outputPanel.dataset.state = state;
  renderAudits(state, report);
  renderRows(inputTable, sourceRows, SOURCE_HEADERS, report.errors);
  if (report.ok) {
    renderRows(outputTable, report.outputRows, TARGET_HEADERS);
    badge.textContent = '照合一致';
    status.textContent = '5行の変換と照合が完了しました。先頭ゼロ付きIDを含む元の値・列順・件数・数量合計が一致しています。';
    errorList.hidden = true;
    errorList.replaceChildren();
  } else {
    renderPlaceholder('出力は保留です。入力の確認が済むまで、結果を確定しません。');
    badge.textContent = '出力を保留';
    status.textContent = `${report.errors.length}か所の確認が必要なため、出力を保留しました。該当する入力セルと下の理由を確認してください。`;
    errorList.replaceChildren(...report.errors.map(error => {
      const item = document.createElement('li');
      item.textContent = error.message;
      return item;
    }));
    errorList.hidden = false;
  }
}

renderHeader(inputTable, SOURCE_HEADERS);
renderHeader(outputTable, TARGET_HEADERS);
caseButtons.forEach(button => button.addEventListener('click', () => resetDemo(button.dataset.case)));
document.querySelector('#convert').addEventListener('click', runDemo);
resetDemo(selectedCase);
