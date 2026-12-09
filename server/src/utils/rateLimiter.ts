export class SlidingWindowRateLimiter {
  private readonly timestamps = new Map<string, number[]>();

  constructor(
    private readonly maxEvents: number,
    private readonly windowMs: number
  ) {}

  allow(key: string, now = Date.now()): boolean {
    const cutoff = now - this.windowMs;
    const list = this.timestamps.get(key) ?? [];
    // Remove expired entries from the front
    let firstValid = 0;
    while (firstValid < list.length && list[firstValid] <= cutoff) {
      firstValid++;
    }
    if (firstValid > 0) {
      list.splice(0, firstValid);
    }

    if (list.length >= this.maxEvents) {
      this.timestamps.set(key, list);
      return false;
    }

    list.push(now);
    this.timestamps.set(key, list);
    return true;
  }

  clear(key: string): void {
    this.timestamps.delete(key);
  }
}
