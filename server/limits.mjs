// Loopback only. Each operation has its own fixed window and budget.
export function rateLimit(now = Date.now) {
  const counters = new Map();
  const caps = {stylist:20, checkout:30, vton:6, admin:12};
  return function check(address, operation) {
    const time = now();
    for (const [key, value] of counters) if (value.until <= time) counters.delete(key);
    const key = address + '/' + operation;
    const counter = counters.get(key) ?? {until:time+60000, count:0};
    counter.count++;
    counters.set(key, counter);
    return counter.count > caps[operation] ? Math.ceil((counter.until-time)/1000) : 0;
  };
}
