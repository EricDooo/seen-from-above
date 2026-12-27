/**
 * The kinds of places the site can search, in the order the data file numbers them.
 * tools/build_data.py has the same list, and decides which building is what.
 *
 * `group` is what the data knew before buildings were told apart. Old links are still written that way.
 */
export const KINDS = [
  { id: 'church', group: 'building', one: 'Church', many: 'Churches' },
  { id: 'temple', group: 'building', one: 'Mosque or temple', many: 'Mosques and temples' },
  { id: 'castle', group: 'castle', one: 'Castle or fort', many: 'Castles and forts' },
  { id: 'home', group: 'building', one: 'House or palace', many: 'Houses and palaces' },
  { id: 'museum', group: 'building', one: 'Museum or theatre', many: 'Museums and theatres' },
  { id: 'school', group: 'building', one: 'School or university', many: 'Schools' },
  { id: 'station', group: 'building', one: 'Station', many: 'Stations' },
  { id: 'stadium', group: 'building', one: 'Stadium or sports hall', many: 'Stadiums' },
  { id: 'tower', group: 'building', one: 'Tower or mill', many: 'Towers and mills' },
  { id: 'public', group: 'building', one: 'Public building', many: 'Town halls and hospitals' },
  { id: 'work', group: 'building', one: 'Office, shop or hotel', many: 'Offices, shops, hotels' },
  { id: 'building', group: 'building', one: 'Building', many: 'Other buildings' },
  { id: 'bunker', group: 'bunker', one: 'Golf bunker', many: 'Golf bunkers' },
  { id: 'park', group: 'park', one: 'Park', many: 'Parks' },
  { id: 'swimming_pool', group: 'swimming_pool', one: 'Swimming pool', many: 'Swimming pools' },
] as const

export type Kind = (typeof KINDS)[number]['id']
export type KindGroup = (typeof KINDS)[number]['group']

export const ALL_KINDS: readonly Kind[] = KINDS.map((kind) => kind.id)

const find = (id: Kind) => KINDS.find((kind) => kind.id === id)!

/** "Golf bunker" for `bunker`. */
export const kindName = (id: Kind): string => find(id).one

export const groupOf = (id: Kind): KindGroup => find(id).group
