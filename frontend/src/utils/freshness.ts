// Updated on each dashboard poll. REST demo readings also count as recent.
export function hasRecentReading(node?: { last_seen: string | null }): boolean {
  if (!node?.last_seen) return false
  const age = Date.now() - Date.parse(node.last_seen)
  return age >= -5000 && age <= 30000
}
