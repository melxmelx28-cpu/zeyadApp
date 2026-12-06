/** Strip HTML tags/entities from Commons metadata values. Shared by discover API. */
export function stripTags(h: string | undefined): string {
  return (h || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-zA-Z]+;|&#\d+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}
