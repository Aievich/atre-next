import {objectsFromSheet, parseDelimited} from './budget-showcase-model.mjs';

const decoder = new TextDecoder();
function zipEntries(buffer) {
  const view = new DataView(buffer);
  let end = view.byteLength - 22;
  const start = Math.max(0, end - 65535);
  while (end >= start && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < start) throw new Error('Не удалось открыть книгу XLSX.');
  const count = view.getUint16(end + 10, true), entries = new Map();
  let offset = view.getUint32(end + 16, true);
  for (let i = 0; i < count; i++) {
    if (view.getUint32(offset, true) !== 0x02014b50) throw new Error('Некорректный архив XLSX.');
    const length = view.getUint16(offset + 28, true);
    const name = decoder.decode(new Uint8Array(buffer, offset + 46, length));
    entries.set(name, {method: view.getUint16(offset + 10, true),
      compressed: view.getUint32(offset + 20, true), size: view.getUint32(offset + 24, true),
      position: view.getUint32(offset + 42, true)});
    offset += 46 + length + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
  }
  return async name => {
    const item = entries.get(name);
    if (!item) return null;
    if (item.size > 60 * 1024 ** 2) throw new Error('Лист XLSX слишком велик. Выгрузите нужные строки в CSV.');
    const {position, compressed, method} = item;
    if (view.getUint32(position, true) !== 0x04034b50) throw new Error('Некорректный архив XLSX.');
    const begin = position + 30 + view.getUint16(position + 26, true) + view.getUint16(position + 28, true);
    const bytes = new Uint8Array(buffer, begin, compressed);
    if (method === 0) return decoder.decode(bytes);
    if (method !== 8 || typeof DecompressionStream === 'undefined') {
      throw new Error('Этот формат сжатия книги недоступен. Сохраните лист в CSV.');
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const reader = stream.getReader(), chunks = [];
    let size = 0;
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > item.size) {
        await reader.cancel();
        throw new Error('Некорректный размер файла внутри книги XLSX.');
      }
      chunks.push(value);
    }
    return new Blob(chunks).text();
  };
}
const xmlItems = (root, tag) => [...root.getElementsByTagNameNS('*', tag)];
function xml(text) {
  if (!text) return null;
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (xmlItems(doc, 'parsererror').length) throw new Error('Не удалось прочитать XML книги XLSX.');
  return doc;
}
const xlsxText = root => xmlItems(root, 't').map(node => node.textContent).join('');
async function readWorkbook(buffer) {
  const read = zipEntries(buffer);
  const [book, rels, strings] = (await Promise.all([
    read('xl/workbook.xml'), read('xl/_rels/workbook.xml.rels'), read('xl/sharedStrings.xml')
  ])).map(xml);
  if (!book || !rels) throw new Error('В книге XLSX не найдены листы.');
  const shared = strings ? xmlItems(strings, 'si').map(xlsxText) : [];
  const targets = new Map(xmlItems(rels, 'Relationship').map(node =>
    [node.getAttribute('Id'), node.getAttribute('Target')]));
  for (const sheet of xmlItems(book, 'sheet')) {
    const id = [...sheet.attributes].find(attr => attr.localName === 'id')?.value;
    const target = targets.get(id);
    if (!target) continue;
    const doc = xml(await read(new URL(target, 'https://xlsx.local/xl/workbook.xml').pathname.slice(1)));
    if (!doc) continue;
    const rows = xmlItems(doc, 'row').map(node => {
      const values = [];
      for (const cell of xmlItems(node, 'c')) {
        const letters = cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
        const column = letters ? [...letters].reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0) - 1 : values.length;
        const raw = xmlItems(cell, 'v')[0]?.textContent ?? '';
        const type = cell.getAttribute('t');
        values[column] = type === 's' ? shared[Number(raw)] : type === 'inlineStr' ? xlsxText(cell) : raw;
      }
      return values;
    }).filter(row => row.some(cell => String(cell ?? '').trim()));
    let records;
    try { records = objectsFromSheet(rows); } catch { continue; }
    if (records.length) return records;
  }
  throw new Error('В XLSX нет заполненного листа с колонками «Регион», «Год», «Вид дохода», «Сумма».');
}

export async function importBudget(file) {
  if (file.size > 25 * 1024 ** 2) throw new Error('Размер файла превышает 25 МБ.');
  if (/\.xlsx$/i.test(file.name)) return readWorkbook(await file.arrayBuffer());
  if (/\.json$/i.test(file.name)) {
    const parsed = JSON.parse((await file.text()).replace(/^\uFEFF/, ''));
    return Array.isArray(parsed) ? parsed : parsed.rows;
  }
  const bytes = await file.arrayBuffer();
  let text;
  try { text = new TextDecoder('utf-8', {fatal: true}).decode(bytes); }
  catch { text = new TextDecoder('windows-1251').decode(bytes); }
  return objectsFromSheet(parseDelimited(text));
}
