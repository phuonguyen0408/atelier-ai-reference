import {money} from './catalog.mjs';
const el = id => document.getElementById(id);
const labels = {received:'Đã tiếp nhận', fulfilled:'Đã hoàn tất', cancelled:'Đã hủy'};
let token = '';
function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value != null) node.textContent = value;
  if (className) node.className = className;
  return node;
}
function signOut() {
  token = '';
  el('workspace').hidden = true;
  el('login').hidden = false;
  el('orders').replaceChildren();
  el('inventory').replaceChildren();
}
async function api(route, body) {
  const response = await fetch('/api/admin/'+route, {method:body?'POST':'GET', headers:{Authorization:'Bearer '+token,
    'Content-Type':'application/json'}, body:body && JSON.stringify(body)});
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401) signOut();
    throw Error(data.error || 'Yêu cầu thất bại.');
  }
  return data;
}
function button(label, action) {
  const control = element('button', label, 'secondary');
  control.type = 'button';
  control.onclick = async () => {
    control.disabled = true;
    try { await action(); }
    catch (e) { el('message').textContent = e.message; }
    finally { control.disabled = false; }
  };
  return control;
}
function orderCard(order) {
  const card = element('article',null,'panel');
  card.append(element('h3',order.id),element('p',new Date(order.created).toLocaleString('vi-VN')+' · '+labels[order.status]));
  const lines = element('ul');
  for (const line of order.lines) lines.append(element('li',line.name+' · '+line.size+' × '+line.quantity+' · '+money(line.subtotal)));
  card.append(lines,element('strong','Tổng '+money(order.total)));
  if (order.status==='received') {
    const actions=element('div',null,'actions');
    for (const [status,label] of [['fulfilled','Hoàn tất đơn'],['cancelled','Hủy và hoàn kho']]) actions.append(button(label, async () => {
      if (!confirm(label+' '+order.id+'?')) return;
      await api('status',{id:order.id,status}); await load('Đã cập nhật đơn.');
    }));
    card.append(actions);
  }
  return card;
}
function inventoryCard(product) {
  const card=element('details',null,'panel');
  card.append(element('summary',product.name+' · '+money(product.price)));
  for (const variant of product.variants) {
    const row=element('div',null,'stock-line');
    const input=element('input');
    input.type='number';input.min='0';input.max='9999';input.value=variant.stock;
    input.setAttribute('aria-label','Tồn kho '+product.name+' '+variant.size);
    row.append(element('span',variant.sku+' · '+variant.size),input,button('Lưu',async () => {
      if (!input.reportValidity() || input.value==='') return;
      await api('stock',{sku:variant.sku,previous:variant.stock,units:input.valueAsNumber});
      variant.stock=input.valueAsNumber;
      el('message').textContent='Đã cập nhật '+variant.sku+'.';
    }));
    card.append(row);
  }
  return card;
}
async function load(message='') {
  const {orders,products}=await api('dashboard');
  el('orders').replaceChildren(...(orders.length ? orders.map(orderCard) : [element('p','Chưa có đơn hàng.')]));
  el('inventory').replaceChildren(...products.map(inventoryCard));
  el('login').hidden=true;el('workspace').hidden=false;el('message').textContent=message;
}
el('login').onsubmit=async event => {
  event.preventDefault();token=el('key').value.trim();el('key').value='';
  try {await load();} catch(e){el('message').textContent=e.message;}
};
el('reload').onclick=()=>load('Đã tải lại dữ liệu.').catch(e=>{el('message').textContent=e.message;});
el('logout').onclick=()=>{signOut();el('message').textContent='Đã đăng xuất.';};
