/** The kinds of places the site can search, in the order the data file numbers them. */
export const KINDS = [
  { id: 'building', one: 'Building', many: 'Buildings' },
  { id: 'swimming_pool', one: 'Swimming pool', many: 'Swimming pools' },
  { id: 'bunker', one: 'Golf bunker', many: 'Golf bunkers' },
  { id: 'park', one: 'Park', many: 'Parks' },
  { id: 'castle', one: 'Castle or fort', many: 'Castles and forts' },
] as const

export type Kind = (typeof KINDS)[number]['id']

export const ALL_KINDS: readonly Kind[] = KINDS.map((kind) => kind.id)

/** "Golf bunker" for `bunker`. */
export const kindName = (id: Kind): string => KINDS.find((kind) => kind.id === id)!.one
