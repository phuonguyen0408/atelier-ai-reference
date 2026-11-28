import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {products, cartKey} from '../public/js/catalog.mjs';
import {checkout} from './checkout.mjs';

const fail = (message, status = 400) => Object.assign(new Error(message), {status});

export function openStore(filename = ':memory:') {
  if (filename !== ':memory:') mkdirSync(dirname(filename), {recursive: true});
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000');
  function atomic(operation) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = operation();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  const seed = structuredClone(products);
  atomic(() => {
    db.exec(`CREATE TABLE IF NOT EXISTS stock (sku TEXT PRIMARY KEY, units INTEGER NOT NULL CHECK(units >= 0));
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY, request_id TEXT UNIQUE NOT NULL, basket TEXT NOT NULL,
        created TEXT NOT NULL, status TEXT NOT NULL, total INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS lines (
        order_id TEXT REFERENCES orders(id), sku TEXT REFERENCES stock(sku),
        detail TEXT NOT NULL, PRIMARY KEY(order_id,sku)
      );`);
    const insert = db.prepare('INSERT OR IGNORE INTO stock VALUES (?,?)');
    for (const product of seed) for (const variant of product.variants) insert.run(variant.sku, variant.stock);
    db.exec('PRAGMA user_version=1');
  });
  function catalog() {
    const stock = new Map(db.prepare('SELECT sku,units FROM stock').all().map(row => [row.sku, row.units]));
    return seed.map(p => ({...p, variants:p.variants.map(v => ({...v, stock:stock.get(v.sku)}))}));
  }
  function receipt(id) {
    const order = db.prepare('SELECT id,created,status,total FROM orders WHERE id=?').get(id);
    if (!order) throw fail('Không tìm thấy đơn.', 404);
    const lines = db.prepare('SELECT detail FROM lines WHERE order_id=? ORDER BY rowid').all(id);
    return {...order, mode:'demo', lines:lines.map(row => JSON.parse(row.detail))};
  }
  function place(items, requestId = randomUUID()) {
    if (typeof requestId !== 'string' || !/^[a-f0-9-]{36}$/i.test(requestId)) throw fail('Mã yêu cầu không hợp lệ.');
    if (!Array.isArray(items) || !items.length || items.length > 50) throw fail('Giỏ hàng không hợp lệ.');
    const basket = JSON.stringify(items.map(item => [item?.key, item?.quantity]));
    return atomic(() => {
      const prior = db.prepare('SELECT id,basket FROM orders WHERE request_id=?').get(requestId);
      if (prior) {
        if (prior.basket !== basket) throw fail('Yêu cầu này đã dùng cho một giỏ hàng khác.', 409);
        return receipt(prior.id);
      }
      const current = catalog();
      const selections = new Map();
      for (const product of current) for (const variant of product.variants) {
        selections.set(product.id + ':' + variant.id, {product, variant});
        selections.set(cartKey(product,variant), {product, variant});
      }
      let order;
      try { order = checkout(items, key => selections.get(key)); }
      catch (e) { throw fail(e.message); }
      db.prepare('INSERT INTO orders VALUES (?,?,?,?,?,?)').run(order.id, requestId, basket, new Date().toISOString(), 'received', order.total);
      for (const line of order.lines) {
        db.prepare('UPDATE stock SET units=units-? WHERE sku=?').run(line.quantity,line.sku);
        db.prepare('INSERT INTO lines VALUES (?,?,?)').run(order.id,line.sku,JSON.stringify(line));
      }
      return receipt(order.id);
    });
  }
  function setStock({sku, previous, units}) {
    if (typeof sku !== 'string' || !Number.isSafeInteger(previous) || !Number.isSafeInteger(units) || units<0 || units>9999)
      throw fail('Số lượng phải từ 0 đến 9999.');
    if (!db.prepare('UPDATE stock SET units=? WHERE sku=? AND units=?').run(units,sku,previous).changes)
      throw fail('Tồn kho đã thay đổi. Hãy tải lại dữ liệu.',409);
  }
  function setStatus({id,status}) {
    if (typeof id !== 'string' || !['fulfilled','cancelled'].includes(status)) throw fail('Trạng thái không hợp lệ.');
    return atomic(() => {
      const order = receipt(id);
      if (order.status === status) return order;
      if (order.status !== 'received') throw fail('Đơn này đã kết thúc.',409);
      if (status === 'cancelled') for (const line of order.lines)
        db.prepare('UPDATE stock SET units=units+? WHERE sku=?').run(line.quantity,line.sku);
      db.prepare('UPDATE orders SET status=? WHERE id=?').run(status,id);
      return receipt(id);
    });
  }
  return {catalog,place,setStock,setStatus,
    orders:() => db.prepare('SELECT id FROM orders ORDER BY rowid DESC LIMIT 100').all().map(r => receipt(r.id)),
    close:() => db.close()};
}
