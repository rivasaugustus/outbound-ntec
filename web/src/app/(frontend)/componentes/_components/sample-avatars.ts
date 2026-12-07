// Gallery (B1c): Ana has a sample photo (inline SVG, no network); Diego's is a Google URL (the e2e
// serves it; elsewhere it may fail and show the initials); Bruno's photo fails to load, so he shows
// his initials; anyone else has no photo.
const photo = (bg: string, fg: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="${bg}"/><circle cx="20" cy="15" r="7" fill="${fg}"/><path d="M6 38c2-9 8-13 14-13s12 4 14 13z" fill="${fg}"/></svg>`)}`;

export const SAMPLE_AVATARS: Record<string, string> = {
  ana: photo("#3B5B7A", "#E9C9A8"),
  diego: "https://lh3.googleusercontent.com/a/gallery-sample=s96-c",
  bruno: "data:image/png;base64,AAAA", // broken on purpose: falls back to the initials
};
