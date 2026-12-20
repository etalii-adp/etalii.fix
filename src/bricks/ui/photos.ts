// Stock photos (Unsplash, free to use under the Unsplash License), loaded at runtime by the
// viewer's browser. Every use has a fallback: the SVG illustration or the initials avatar.

const U = (id: string, w: number, faces = false) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70${faces ? '&crop=faces&h=' + w : ''}`

/** Image keys (as used by Illustration) → Unsplash photo id. Keys not listed stay as drawings. */
export const PHOTOS: Record<string, string> = {
  site: '1534351590666-13e3e96b5017', // boats moored along an Amsterdam canal
  render: '1760936923160-b522bfbc35de', // large wooden structure with people below
  timber: '1759899564526-ed590258cb4d', // modern wooden buildings
  moodboard: '1763307411452-43cfd9f516ce', // collage of papers and swatches
  cat: '1573865526739-10659fec78a5', // orange and white cat
  tree: '1543258103-a62bdc069871', // Christmas tree
  restaurant: '1414235077428-338989a2e8c0', // dish on a plate
  dinner: '1786209677036-1580ca1b280d', // long dining table, dim restaurant
  pottery: '1595351298020-038700609878', // shaping clay on a wheel
  climbing: '1564769662533-4f00a87b4056', // indoor climbing
  wedding: '1764731080480-58b18e519bd9', // wedding invitations with pine branches
  construction: '1508450859948-4e04fabaa4ea', // building under construction
}

/** Entities that show a photo as their blob thumbnail and in their detail view. */
export const ENTITY_PHOTO: Record<string, string> = {
  'e-pottery': 'pottery',
  'e-climb': 'climbing',
  'e-mom': 'dinner',
  'e-site': 'construction',
  't-tree': 'tree',
  'g-invite': 'wedding',
}

/** People (and the two personas) → portrait photo id. */
export const PORTRAITS: Record<string, string> = {
  'p-sander': '1568602471122-7832951cc4c5',
  'p-noor': '1534528741775-53994a69daeb',
  'p-ingrid': '1525599428495-0441bd5c67de',
  'p-joris': '1500648767791-00dcc994a43e',
  'p-fleur': '1580489944761-15a19d654956',
  'p-eva': '1544005313-94ddf0286df2',
  'p-lotte': '1497881807663-38b9a95b7192',
  'p-mom': '1719037108848-685e9e599827',
  'p-sanne': '1786555937872-66bf2c2bc4f3',
  'p-ruben': '1506794778202-cad84cf45f1d',
}
PORTRAITS.sander = PORTRAITS['p-sander']
PORTRAITS.noor = PORTRAITS['p-noor']

export const photoUrl = (key: string, w = 800) => (PHOTOS[key] ? U(PHOTOS[key], w) : null)
export const portraitUrl = (ref: string, size: number) => (PORTRAITS[ref] ? U(PORTRAITS[ref], Math.min(400, Math.max(64, Math.round(size * 2))), true) : null)
