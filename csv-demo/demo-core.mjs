export const SOURCE_HEADERS = Object.freeze(['管理ID', '品名', '数量', '保管場所', 'メモ']);
export const COLUMN_MAP = Object.freeze([
  Object.freeze({ source: '管理ID', target: '商品ID' }),
  Object.freeze({ source: '品名', target: '商品名' }),
  Object.freeze({ source: '保管場所', target: 'ロケーション' }),
  Object.freeze({ source: '数量', target: '個数' }),
  Object.freeze({ source: 'メモ', target: '備考' }),
]);
export const TARGET_HEADERS = Object.freeze(COLUMN_MAP.map(column => column.target));

const SAMPLE_ROWS = Object.freeze([
  Object.freeze({ 管理ID: '00012345678901234567', 品名: '青いノート', 数量: '2', 保管場所: 'A-01', メモ: '見本用' }),
  Object.freeze({ 管理ID: '00007', 品名: '白いペン', 数量: '1', 保管場所: 'A-02', メモ: '' }),
  Object.freeze({ 管理ID: '00120', 品名: '付せん', 数量: '3', 保管場所: 'B-01', メモ: '' }),
  Object.freeze({ 管理ID: '00042', 品名: '書類ケース', 数量: '2', 保管場所: 'B-02', メモ: '小サイズ' }),
  Object.freeze({ 管理ID: '00081', 品名: 'ラベル', 数量: '1', 保管場所: 'C-01', メモ: '' }),
]);

export function makeSample(kind = 'normal') {
  if (!['normal', 'hold'].includes(kind)) throw new Error('Unknown sample kind');
  const rows = SAMPLE_ROWS.map(row => ({ ...row }));
  if (kind === 'hold') {
    rows[3]['管理ID'] = rows[1]['管理ID'];
    rows[4]['数量'] = '';
  }
  return rows;
}

export function validateRows(rows) {
  const errors = [];
  const ids = new Map();
  rows.forEach((row, index) => {
    const rowNumber = index + 1;
    for (const header of SOURCE_HEADERS) {
      if (typeof row[header] !== 'string') {
        errors.push({ row: rowNumber, column: header, message: `${rowNumber}行目の「${header}」が文字列として保持されていません。` });
      }
    }
    const id = row['管理ID'];
    if (typeof id === 'string') {
      if (!id.trim()) errors.push({ row: rowNumber, column: '管理ID', message: `${rowNumber}行目の管理IDが空欄です。` });
      else if (ids.has(id)) errors.push({ row: rowNumber, column: '管理ID', message: `${rowNumber}行目の管理ID「${id}」が${ids.get(id)}行目と重複しています。` });
      else ids.set(id, rowNumber);
    }
    const quantity = row['数量'];
    if (typeof quantity === 'string' && !/^\d+$/.test(quantity)) {
      errors.push({ row: rowNumber, column: '数量', message: quantity === '' ? `${rowNumber}行目の数量が空欄です。` : `${rowNumber}行目の数量を0以上の整数として確認できません。` });
    }
  });
  return errors;
}

function quantityTotal(values) {
  if (!values.every(value => typeof value === 'string' && /^\d+$/.test(value))) return null;
  return values.reduce((total, value) => total + BigInt(value), 0n).toString();
}

export function auditTransformation(sourceRows, outputRows, outputHeaders = TARGET_HEADERS) {
  const rowCountMatches = sourceRows.length === outputRows.length;
  const columnOrderMatches = outputHeaders.length === TARGET_HEADERS.length && TARGET_HEADERS.every((header, index) => outputHeaders[index] === header);
  const idsMatch = rowCountMatches && sourceRows.every((row, index) => row['管理ID'] === outputRows[index]['商品ID']);
  const allValuesMatch = rowCountMatches && sourceRows.every((row, index) => COLUMN_MAP.every(column => typeof row[column.source] === 'string' && row[column.source] === outputRows[index][column.target]));
  const sourceQuantityTotal = quantityTotal(sourceRows.map(row => row['数量']));
  const outputQuantityTotal = quantityTotal(outputRows.map(row => row['個数']));
  return {
    rowCountMatches,
    columnOrderMatches,
    idsMatch,
    allValuesMatch,
    quantityTotalMatches: sourceQuantityTotal !== null && sourceQuantityTotal === outputQuantityTotal,
    sourceQuantityTotal,
    outputQuantityTotal,
  };
}

export function transformSample(rows) {
  const errors = validateRows(rows);
  if (errors.length) return { ok: false, errors, outputHeaders: [...TARGET_HEADERS], outputRows: [], checks: null, sourceCount: rows.length };
  const outputRows = rows.map(row => Object.fromEntries(COLUMN_MAP.map(column => [column.target, row[column.source]])));
  const checks = auditTransformation(rows, outputRows);
  const ok = checks.rowCountMatches && checks.columnOrderMatches && checks.idsMatch && checks.allValuesMatch && checks.quantityTotalMatches;
  return { ok, errors: ok ? [] : [{ message: '変換後の値・件数の照合が一致しませんでした。' }], outputHeaders: [...TARGET_HEADERS], outputRows: ok ? outputRows : [], checks, sourceCount: rows.length };
}
