import {categories, getProduct, products} from '../public/js/catalog.mjs';
import {geminiConfig, geminiRecommendation} from './gemini.mjs';

const clean = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';

function number(value, min, max) {
  if (value === '' || value == null) return null;
  const numeric = typeof value === 'string' || typeof value === 'number' ? Number(value) : NaN;
  if (!Number.isFinite(numeric) || numeric < min || numeric > max) {
    throw new Error('Số đo hoặc ngân sách ngoài phạm vi của Stylist.');
  }
  return numeric;
}

function budgetFromText(text) {
  const match = text.toLowerCase().match(/(ngân sách(?: khoảng| là| tầm)?|dưới|tối đa|không quá|budget)\s*[:=]?\s*(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(triệu|tr\b|nghìn|ngàn|k\b|₫|đồng|vnd)?/u);
  if (!match) return null;
  const [, clause, amount, unit] = match;
  // A suffix disambiguates decimal units, e.g. "1,5 triệu"; a bare thousands
  // group such as "500.000" is a VND amount.
  const multiplier = ['triệu', 'tr'].includes(unit) ? 1000000 : ['k', 'nghìn', 'ngàn'].includes(unit) ? 1000 : 1;
  const numeric = multiplier === 1 && /[.,]\d{3}$/.test(amount)
    ? Number(amount.replace(/[.,]/g, ''))
    : Number(amount.replace(',', '.')) * multiplier;
  if (!unit && numeric < 1000 && !/^(ngân sách|budget)/.test(clause)) return null;
  return Number.isFinite(numeric) && numeric >= 0 ? Math.min(100000000, Math.floor(numeric)) : null;
}

export function normalizeProfile(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Hồ sơ không hợp lệ.');
  const need = clean(input.need, 2000);
  if (!need) throw new Error('Hãy nhập nhu cầu của bạn.');
  const history = Array.isArray(input.history) ? input.history.slice(-3).map(item => clean(item, 600)).filter(Boolean) : [];
  const explicitBudget = number(input.budget, 0, 100000000);
  const prior = [...history].reverse().map(budgetFromText).find(value => value !== null);
  return {
    need, history,
    height: number(input.height, 80, 250),
    weight: number(input.weight, 15, 350),
    budget: explicitBudget ?? budgetFromText(need) ?? prior ?? null,
    style: clean(input.style, 100),
    color: clean(input.color, 100),
    size: clean(input.size, 20),
  };
}

function candidateProducts(profile) {
  return products.filter(product =>
    product.price <= (profile.budget ?? Infinity) &&
    product.variants.some(variant => variant.stock > 0 &&
      (!profile.size || !product.vtonCategory || variant.size === profile.size))
  );
}

function normalizeText(text) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/đ/g, 'd');
}

export function localStylist(profile) {
  const text = normalizeText([profile.need, profile.style, ...(profile.history ?? [])].join(' '));
  const wantedColor = normalizeText(profile.color ?? '');
  const ranked = candidateProducts(profile).map(product => {
    const tags = product.tags.filter(tag => text.includes(normalizeText(tag)));
    const color = normalizeText(product.finish);
    const mentionsCategory = text.includes(normalizeText(categories[product.category]));
    const score = tags.length + (mentionsCategory ? 3 : 0) + (wantedColor && color.includes(wantedColor) ? 3 : 0);
    return {product, tags, score};
  }).sort((first, second) => second.score - first.score || first.product.price - second.product.price);
  const picks = [];
  const seen = new Set();
  let remaining = profile.budget ?? Infinity;
  for (const {product, tags} of ranked) {
    if (picks.length >= 4 || seen.has(product.category) || product.price > remaining) continue;
    picks.push({id: product.id, reason: tags.length ? 'Phù hợp với phong cách ' + tags[0] + '.' : product.description + '.'});
    seen.add(product.category);
    remaining -= product.price;
  }
  return {
    mode: 'demo',
    message: picks.length
      ? 'Mình đã chọn vài món từ danh mục Atelier dựa trên nhu cầu bạn chia sẻ. Hãy xem từng món để chọn kích thước.'
      : 'Mình chưa tìm được lựa chọn phù hợp. Bạn có thể đổi size hoặc điều chỉnh ngân sách.',
    picks,
  };
}

export function validatePicks(raw, profile, allowed = candidateProducts(profile)) {
  if (typeof raw?.message !== 'string' || !Array.isArray(raw.picks)) {
    throw Object.assign(new Error('Gemini trả dữ liệu không hợp lệ.'), {status: 502});
  }
  const catalog = new Set(allowed.map(product => product.id));
  const seen = new Set();
  let remaining = profile.budget ?? Infinity;
  const picks = [];
  for (const item of raw.picks) {
    if (!catalog.has(item?.id) || seen.has(item.id) || picks.length === 5) continue;
    const product = getProduct(item.id);
    if (product.price > remaining) continue;
    seen.add(product.id);
    remaining -= product.price;
    picks.push({id: product.id, reason: clean(item.reason, 400)});
  }
  return {mode: 'gemini', message: clean(raw.message, 1000), picks};
}

export async function recommend(input) {
  const profile = normalizeProfile(input);
  if (input.consent !== true || !process.env.GEMINI_API_KEY?.trim()) return localStylist(profile);
  const config = geminiConfig();
  if (!config) throw Object.assign(new Error('Cấu hình model Gemini chưa hợp lệ.'), {status: 503});
  const products = candidateProducts(profile);
  if (!products.length) return localStylist(profile);
  const catalog = products.map(({id, name, category, price, description, tags, finish, material, variants}) => ({
    id, name, category, price, description, tags, finish, material,
    sizes: variants.filter(variant => variant.stock > 0).map(variant => variant.size),
  }));
  return validatePicks(await geminiRecommendation(config, profile, catalog), profile, products);
}
