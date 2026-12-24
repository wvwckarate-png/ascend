// How much time was left on a timed practice exam, remembered on this device so leaving and coming back carries on from
// there instead of handing out the full time again.
const key = (examId: string) => `ascend-exam-clock-${examId}`;

/** Seconds to start the clock at: what was left last time, or the full time if this exam has no remembered clock. */
export function secondsLeft(examId: string, fullSeconds: number): number {
  try {
    const raw = localStorage.getItem(key(examId));
    const left = raw === null ? NaN : Number(raw);
    return Number.isFinite(left) && left >= 0 && left <= fullSeconds ? left : fullSeconds;
  } catch { return fullSeconds; }
}
export function rememberClock(examId: string | null, seconds: number) { if (!examId) return; try { localStorage.setItem(key(examId), String(seconds)); } catch { /* private mode: the clock just isn't remembered */ } }
export function forgetClock(examId: string | null) { if (!examId) return; try { localStorage.removeItem(key(examId)); } catch { /* nothing stored */ } }
