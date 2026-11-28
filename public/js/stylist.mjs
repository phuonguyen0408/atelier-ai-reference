import {getProduct, money} from './catalog.mjs';

export function setupStylist({request, renderCards, addOutfitToCart, addOutfitToFitting}) {
  const byId = id => document.getElementById(id);
  const form = byId('stylist-form');
  const chat = byId('stylist-chat');
  const status = byId('stylist-status');
  const send = form.querySelector('button[type="submit"]');
  let history = [];
  let current = [];
  let outfitSize = '';
  let pending;

  function addMessage(role, text) {
    const entry = document.createElement('div');
    entry.className = 'chat-message ' + role;
    const label = document.createElement('strong');
    label.textContent = role === 'visitor' ? 'Bạn' : 'Atelier Stylist';
    const paragraph = document.createElement('p');
    paragraph.textContent = text;
    entry.append(label, paragraph);
    chat.append(entry);
    while (chat.childElementCount > 12) chat.firstElementChild.remove();
    chat.scrollTop = chat.scrollHeight;
  }

  function showOutfit(picks, size) {
    current = picks;
    outfitSize = size;
    byId('recommendations').innerHTML = renderCards(picks, size);
    byId('outfit-summary').hidden = byId('add-look').hidden = picks.length === 0;
    byId('outfit-empty').hidden = picks.length > 0;
    byId('outfit-total').textContent = money(picks.reduce((sum, pick) => sum + getProduct(pick.id).price, 0));
  }

  function reset() {
    pending?.abort();
    pending = undefined;
    history = [];
    form.reset();
    chat.replaceChildren();
    status.textContent = '';
    byId('outfit-empty').textContent = 'Bộ phối sẽ xuất hiện sau khi bạn gửi yêu cầu.';
    send.disabled = false;
    showOutfit([], '');
    addMessage('stylist', 'Bạn đang chuẩn bị cho dịp nào? Mình có thể gợi ý vài món theo phong cách và ngân sách của bạn.');
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending) return;
    const {consent, ...profile} = Object.fromEntries(new FormData(form));
    profile.need = profile.need.trim();
    if (!profile.need) {
      status.textContent = 'Hãy nhập nhu cầu của bạn.';
      return;
    }
    const currentRequest = new AbortController();
    pending = currentRequest;
    send.disabled = true;
    status.textContent = 'Đang chọn sản phẩm…';
    byId('outfit-empty').textContent = 'Đang tìm bộ phối phù hợp…';
    showOutfit([], '');
    addMessage('visitor', profile.need);
    try {
      const result = await request('/api/stylist', {...profile, history, consent: consent === 'on'}, currentRequest.signal);
      if (currentRequest.signal.aborted) return;
      const label = result.mode === 'gemini' ? 'Gemini' : 'DEMO';
      status.textContent = label + ' · ' + (result.picks.length ? 'Bộ phối đã sẵn sàng.' : 'Chưa có bộ phối phù hợp.');
      addMessage('stylist', result.message);
      form.elements.need.value = '';
      form.elements.need.focus();
      history = [...history, profile.need].slice(-3);
      byId('outfit-empty').textContent = 'Hãy thử thêm ngân sách, màu sắc hoặc thay đổi kích thước.';
      showOutfit(result.picks, profile.size);
    } catch (error) {
      if (!currentRequest.signal.aborted) {
        status.textContent = error.message;
        byId('outfit-empty').textContent = 'Bộ phối sẽ xuất hiện khi yêu cầu được xử lý.';
      }
    } finally {
      if (pending === currentRequest) {
        pending = undefined;
        send.disabled = false;
      }
    }
  });

  byId('stylist-reset').onclick = reset;
  byId('stylist-suggestions').addEventListener('click', event => {
    const suggestion = event.target.closest('[data-suggestion]')?.dataset.suggestion;
    if (!suggestion) return;
    form.elements.need.value = suggestion;
    form.elements.need.focus();
  });
  byId('add-look').onclick = () => addOutfitToFitting(current);
  byId('add-look-cart').onclick = () => addOutfitToCart(current, outfitSize);

  reset();
  fetch('/api/health')
    .then(response => response.json())
    .then(config => {
      byId('stylist-mode').textContent = config.stylist === 'gemini' ? 'Gemini đã cấu hình' : 'Stylist demo';
    })
    .catch(() => { byId('stylist-mode').textContent = 'Stylist'; });
}
