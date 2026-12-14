// The pinned upstream prices document uses 7.2 as its USD-to-CNY fallback.
// This is a configurable estimate, never a claim about a live exchange rate.
export const DEFAULT_USD_TO_CNY = 7.2;
export const DEFAULT_RATE_AS_OF = '2026-11-28';
export const CURRENCY_STORAGE_KEY = 'local.claude-studio.currency.v1';
const validRate = value => typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 1000;

export function mountCurrencySettings({container, store, onChange = () => {}, storage}) {
  let disposed = false;
  if (storage === undefined) { try { storage = globalThis.localStorage; } catch { storage = null; } }
  const readRate = () => {
    try {
      const value = JSON.parse(storage.getItem(CURRENCY_STORAGE_KEY) || 'null')?.usdToCny;
      return validRate(value) ? value : DEFAULT_USD_TO_CNY;
    } catch { return DEFAULT_USD_TO_CNY; }
  };
  let rate = readRate();
  const section = document.createElement('section');
  section.className = 'section cs-currency-settings';
  const heading = document.createElement('h3');heading.textContent = '会话费用';
  const currencyLabel = document.createElement('label');currencyLabel.className = 'row';
  const currencyText = document.createElement('span');currencyText.textContent = '费用显示币种';
  const currency = document.createElement('select');currency.setAttribute('aria-label', '费用显示币种');
  for (const [value, label] of [['CNY','人民币'], ['USD','美元'], ['off','关闭费用提示']]) {
    const option = document.createElement('option');option.value = value;option.textContent = label;currency.append(option);
  }
  currencyLabel.append(currencyText, currency);
  const rateLabel = document.createElement('label');rateLabel.className = 'row';
  const rateText = document.createElement('span');rateText.textContent = '美元兑人民币系数';
  const input = document.createElement('input');input.type = 'number';input.min = '0.0001';input.max = '1000';input.step = 'any';input.inputMode = 'decimal';input.style.width = '92px';input.setAttribute('aria-label', '美元兑人民币系数');
  rateLabel.append(rateText, input);
  const hint = document.createElement('p');hint.className = 'hint';hint.textContent = '美元费用按此系数估算人民币，不使用实时汇率。已有人民币金额直接显示。';
  const status = document.createElement('p');status.className = 'hint';status.setAttribute('role','status');status.hidden = true;
  section.append(heading, currencyLabel, rateLabel, hint, status);container.append(section);
  function readExchangeRate() {
    return {usdToCny:rate,source:rate===DEFAULT_USD_TO_CNY?'DSH prices.json 内置参考系数（非实时汇率）':'工作台参考系数（非实时汇率；日期为本次采用日期）',asOf:rate===DEFAULT_USD_TO_CNY?DEFAULT_RATE_AS_OF:new Date().toISOString().slice(0,10)};
  }
  function readPrefs() { return {billingCurrency: store.getSnapshot().billingCurrency, usdToCny: rate}; }
  function sync() {
    if (disposed) return;
    const value = readPrefs();currency.value = value.billingCurrency;input.value = String(rate);
    rateLabel.hidden = value.billingCurrency !== 'CNY';hint.hidden = value.billingCurrency === 'off';
  }
  function changed() { sync();onChange(readPrefs()); }
  const changeCurrency = () => store.set({billingCurrency: currency.value});
  const changeRate = () => {
    const next = Number(input.value);
    if (!input.value.trim() || !validRate(next)) {
      status.textContent = '请输入大于 0、且不超过 1000 的换算系数。';status.hidden = false;sync();return;
    }
    rate = next;status.hidden = true;
    try { storage.setItem(CURRENCY_STORAGE_KEY, JSON.stringify({usdToCny: rate})); }
    catch { status.textContent = '本次窗口内有效，浏览器未允许保存换算系数。';status.hidden = false; }
    changed();
  };
  const onStorage = event => {
    if (event.key !== null && event.key !== CURRENCY_STORAGE_KEY) return;
    rate = readRate();changed();
  };
  currency.addEventListener('change', changeCurrency);input.addEventListener('change', changeRate);
  window.addEventListener('storage', onStorage);
  const unsubscribe = store.subscribe(changed);
  sync();
  return {readPrefs, readExchangeRate, sync, dispose() {
    if (disposed) return;disposed = true;unsubscribe();window.removeEventListener('storage', onStorage);
    currency.removeEventListener('change', changeCurrency);input.removeEventListener('change', changeRate);section.remove();
  }};
}
