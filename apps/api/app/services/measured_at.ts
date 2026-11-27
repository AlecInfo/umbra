/*
| The agent's clock dates a sample — it knows when it measured, and a
| heartbeat can sit in a retry queue. But a Raspberry Pi has no RTC: until NTP
| syncs after boot it reports 1970 or the last shutdown, and that sample would
| land in the wrong chunk and could stay "the latest reading" for months. Any
| timestamp further than this from the server's clock is replaced by it.
*/
const MAX_CLOCK_SKEW_MS = 2 * 60_000

export function measuredAt(agentTimestamp: string | undefined, now = new Date()): Date {
  if (!agentTimestamp) return now
  const at = new Date(agentTimestamp)
  return Math.abs(at.getTime() - now.getTime()) > MAX_CLOCK_SKEW_MS ? now : at
}
