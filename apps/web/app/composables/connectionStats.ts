/*
| Figures drawn from the VPN session history (/connections), shared by the
| dashboard and the Connections page so the two always agree. The dashboard's
| bandwidth tile used to be a hard-coded "1.2 GB" left over from the mock-ups.
*/
export interface SessionTraffic {
  connectedAt: string
  bytesSent: number
  bytesReceived: number
  device?: string | null
}

export const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString()

/** Traffic of the sessions started today. */
export function trafficToday(list: SessionTraffic[]): number {
  return list.filter(c => isToday(c.connectedAt)).reduce((sum, c) => sum + c.bytesSent + c.bytesReceived, 0)
}

/** How many different machines have connected through the VPN. */
export function distinctDevices(list: SessionTraffic[]): number {
  return new Set(list.map(c => c.device).filter(Boolean)).size
}

/** A byte count as a number and its unit, for the stat tiles. */
export function splitBytes(total: number): { value: string; unit: string } {
  if (total >= 1_073_741_824) return { value: (total / 1_073_741_824).toFixed(1), unit: 'GB' }
  if (total >= 1_048_576)     return { value: (total / 1_048_576).toFixed(0), unit: 'MB' }
  if (total >= 1024)          return { value: (total / 1024).toFixed(0), unit: 'KB' }
  return { value: String(total), unit: 'B' }
}
