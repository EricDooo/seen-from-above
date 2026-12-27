"""Builds the two files the website loads, data/shapes.bin and data/names.bin, from raw OpenStreetMap outlines.

Usage: python tools/build_data.py <folder with castle, famous, bunker, labels and towns .tsv.gz>

raw/sample.jsonl.gz is always added. raw/useful.txt.gz lists the outlines that came closest to 420 emoji, symbol
and letter shapes, and those are always kept.

Each outline becomes 48 evenly spaced points around its middle, stored as whole numbers from -127 to 127, where
127 is as far as that outline reaches. src/lib/search/outlines.ts reads the result.
"""

import gzip
import json
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from typing import NamedTuple

import cv2
import numpy as np

POINTS = 48
OUTLINES_ON_SITE = 300_000

# What each kind of building is labelled as in OpenStreetMap. A building with several labels is the first that fits,
# so a church with a museum in it is a church.
BUILDING_LABELS = [
    ('station', 'train_station railway_station station halt bus_station ferry_terminal'),
    ('stadium', 'stadium sports_centre sports_hall ice_rink grandstand riding_hall arena velodrome water_park'),
    ('temple', 'muslim jewish buddhist hindu shinto taoist sikh jain chinese_folk confucian caodaism bahai'),
    ('church', 'christian church chapel cathedral basilica monastery convent abbey priory wayside_shrine wayside_chapel'),
    ('temple', 'mosque synagogue temple shrine pagoda'),
    ('school', 'school university college kindergarten music_school research_institute'),
    (
        'tower',
        'tower water_tower bell_tower communications_tower lighthouse windmill watermill city_gate gatehouse '
        'observatory',
    ),
    (
        'museum',
        'museum gallery theatre arts_centre cinema library aquarium planetarium concert_hall exhibition_centre '
        'conference_centre events_venue',
    ),
    (
        'public',
        'townhall courthouse hospital police fire_station government public public_building civic post_office '
        'community_centre social_facility prison clinic embassy',
    ),
    (
        'home',
        'house apartments residential detached semidetached_house terrace villa mansion palace manor dormitory farm '
        'farmhouse barn hut cabin bungalow alpine_hut',
    ),
    (
        'work',
        'office commercial retail hotel hostel guest_house supermarket mall bank warehouse industrial factory works '
        'shop restaurant cafe pub casino marketplace brewery studio',
    ),
]

# In the order of src/lib/kinds.ts.
KINDS = ['church', 'temple', 'castle', 'home', 'museum', 'school', 'station', 'stadium', 'tower', 'public', 'work']
KINDS += ['building', 'bunker', 'park', 'swimming_pool']
SAMPLED = ['building', 'swimming_pool', 'park']  # smaller sets for a few cities
WORLDWIDE = ['castle', 'famous', 'bunker']  # one download each; "famous" holds buildings with a Wikipedia page
LINES_PER_JOB = 4000

SMALLEST_AREA, LARGEST_AREA = 6, 5e7  # square metres
FURTHEST_REACH = 3.15  # for an outline with an area of 1; anything beyond it is far too long and thin
RECTANGLES_KEPT = 150  # of each set, since one rectangle looks much like another
FURTHEST_TOWN = 80  # kilometres

METRES_PER_DEGREE = 111_320
EARTH_RADIUS = 6371  # kilometres


class Outline(NamedTuple):
    points: np.ndarray  # whole numbers from -127 to 127
    longitude: float
    latitude: float
    size: float  # the square root of the area, in metres
    reach: float  # what 127 stands for, for an area of 1
    rectangle: float  # length divided by width if it is nearly a rectangle, otherwise 0


class Place(NamedTuple):
    source: str  # one of WORLDWIDE or SAMPLED
    osm: int  # OpenStreetMap number, negative for a relation
    name: str
    wikipedia: str
    outline: Outline


def main(folder):
    useful = {int(number) for number in read_text('raw/useful.txt.gz').split()}
    worldwide = read_worldwide(folder)
    sets = [
        list(worldwide['castle'].values()),
        list(worldwide['famous'].values()),
        *read_sample(),
        list(worldwide['bunker'].values()),
    ]
    places, alike = drop_repeats(sets)
    chosen = choose(places, alike, useful)
    print(f'{len(places)} outlines after dropping repeats and plain rectangles, {len(chosen)} kept')
    write_files(chosen, find_kinds(folder, chosen), nearest_towns(folder, chosen))


# Reading


def read_worldwide(folder):
    """The places in each download, by OpenStreetMap number."""
    places = {source: {} for source in WORLDWIDE}
    with ProcessPoolExecutor(8) as pool:
        for batch in pool.map(read_lines, split_into_jobs(folder)):
            for place in batch:
                places[place.source].setdefault(place.osm, place)
    return places


def split_into_jobs(folder):
    for source in WORLDWIDE:
        with gzip.open(folder / f'{source}.tsv.gz', 'rt', encoding='utf-8') as file:
            columns = next(file).rstrip('\n').split('\t')
            lines = []
            for line in file:
                lines.append(line)
                if len(lines) == LINES_PER_JOB:
                    yield source, columns, lines
                    lines = []
            if lines:
                yield source, columns, lines


def read_lines(job):
    source, columns, lines = job
    places = []
    for line in lines:
        values = dict(zip(columns, line.rstrip('\n').split('\t')))
        ring = biggest_ring(values.get('?g', ''))
        outline = make_outline(ring) if ring is not None else None
        osm = osm_number(values['?s'])
        if outline and osm:
            name = unquote(values.get('?en', '')) or unquote(values.get('?name', ''))
            places.append(Place(source, osm, name, unquote(values.get('?w', '')), outline))
    return places


def osm_number(address):
    """The number in an address such as <https://www.openstreetmap.org/way/123>, negative for a relation."""
    match = re.search(r'/(way|relation)/(\d+)', address)
    if not match:
        return None
    return int(match[2]) if match[1] == 'way' else -int(match[2])


def read_sample():
    """The smaller sets for a few cities, one list for each kind. Its bunkers are left out: those are worldwide now."""
    places = {}
    for line in read_text('raw/sample.jsonl.gz').splitlines():
        kind, _, osm, name, ring = json.loads(line)
        if kind not in SAMPLED:
            continue
        outline = make_outline(np.array(ring, float))
        if outline:
            places[osm] = Place(kind, osm, name, '', outline)
    return [[place for place in places.values() if place.source == kind] for kind in SAMPLED]


def biggest_ring(geometry):
    """The outer ring with the largest area in a text such as MULTIPOLYGON(((1 2,3 4,...)))."""
    if 'POLYGON' not in geometry:
        return None
    outer_rings = re.findall(r'\(\(([^()]+)\)', geometry)  # only outer rings follow a double bracket
    rings = [np.array(re.split('[ ,]+', ring.strip()), float).reshape(-1, 2) for ring in outer_rings]

    def area(ring):
        x, y = (ring - ring[0]).T
        return abs(np.dot(x[:-1], y[1:]) - np.dot(x[1:], y[:-1]))

    return max(rings, key=area, default=None)


def unquote(text):
    """The words in a value such as "Château d'If"@fr."""
    without_quotes = re.sub(r'^"|"(@[\w-]+)?$', '', text)
    return re.sub(r'\\(.)', r'\1', without_quotes).strip()


def read_text(path):
    with gzip.open(path, 'rt', encoding='utf-8') as file:
        return file.read()


# Outlines


def make_outline(ring):
    """Turns a ring of longitudes and latitudes into an Outline. None if it can't be used."""
    if len(ring) > 1 and (ring[0] == ring[-1]).all():
        ring = ring[:-1]
    if len(ring) < 3:
        return None

    # From degrees to metres, seen from above: x to the east and y to the south.
    longitude, latitude = ring.mean(axis=0)
    narrowing = np.cos(np.radians(latitude))
    x = (ring[:, 0] - longitude) * narrowing * METRES_PER_DEGREE
    y = (latitude - ring[:, 1]) * METRES_PER_DEGREE
    corners = np.c_[x, y]
    centimetres = (corners * 100).astype('f4')

    moments = cv2.moments(centimetres.reshape(-1, 1, 2))
    area = abs(moments['m00']) / 1e4
    if not SMALLEST_AREA <= area < LARGEST_AREA:
        return None
    middle = np.array([moments['m10'], moments['m01']]) / moments['m00'] / 100
    size = np.sqrt(area)

    points = spread_evenly((corners - middle) / size)
    reach = np.abs(points).max()
    stored = np.round(points / reach * 127).astype('i1')
    # The page works out the reach from the stored points, which comes out slightly different, so check both.
    if max(reach, 127 / np.sqrt(max(1, area_inside(stored)))) > FURTHEST_REACH:
        return None

    return Outline(
        points=stored,
        longitude=longitude + middle[0] / METRES_PER_DEGREE / narrowing,
        latitude=latitude - middle[1] / METRES_PER_DEGREE,
        size=size,
        reach=reach,
        rectangle=rectangle_proportions(centimetres, area * 1e4),
    )


def spread_evenly(corners):
    """POINTS points at equal distances along the outline."""
    closed = np.r_[corners, corners[:1]]
    travelled = np.r_[0, np.cumsum(np.hypot(*np.diff(closed, axis=0).T))]
    stops = np.linspace(0, travelled[-1], POINTS, endpoint=False)
    return np.c_[np.interp(stops, travelled, closed[:, 0]), np.interp(stops, travelled, closed[:, 1])]


def area_inside(points):
    x, y = points.astype(float).T
    return abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1))) / 2


def rectangle_proportions(corners, area):
    width, height = cv2.minAreaRect(corners)[1]
    if area / max(width * height, 1) <= 0.95:
        return 0
    return max(width, height) / max(min(width, height), 1)


# Choosing


def drop_repeats(sets):
    """Joins the sets, without places that were in an earlier one and without most of the plain rectangles.

    Also returns how many outlines in the same set look like each one.
    """
    places, alike, seen = [], [], set()
    for places_in_set in sets:
        new = thin_out_rectangles([place for place in places_in_set if place.osm not in seen])
        seen.update(place.osm for place in places_in_set)
        if new:
            places += new
            alike.append(count_alike(new))
    return places, np.concatenate(alike)


def thin_out_rectangles(places):
    """Keeps a few rectangles, from square to long, and everything else."""
    others = [place for place in places if not place.outline.rectangle]
    rectangles = sorted(
        (place for place in places if place.outline.rectangle),
        key=lambda place: place.outline.rectangle,
    )
    if not rectangles:
        return places
    kept = np.linspace(0, len(rectangles) - 1, min(RECTANGLES_KEPT, len(rectangles))).astype(int)
    return others + [rectangles[i] for i in sorted(set(kept))]


def count_alike(places):
    """How many outlines look like each one, itself included.

    The sizes of an outline's lowest frequencies say what it looks like whichever way it is turned. Outlines are
    alike when those sizes round to the same numbers.
    """
    points = np.array([place.outline.points for place in places], 'f4')
    reaches = np.array([place.outline.reach for place in places], 'f4')
    points = points * reaches[:, None, None] / 127
    sizes = np.abs(np.fft.fft(points[..., 0] + 1j * points[..., 1], axis=1)) / POINTS
    lowest = sizes[:, [1, -1, 2, -2, 3, -3, 4, -4, 5, -5]]

    # An outline that goes round the other way has each pair swapped.
    other_way = lowest[:, 0] < lowest[:, 1]
    lowest[other_way] = lowest[other_way][:, [1, 0, 3, 2, 5, 4, 7, 6, 9, 8]]

    rounded = np.round(lowest / 0.12).astype(int)
    _, group, count = np.unique(rounded, axis=0, return_inverse=True, return_counts=True)
    return count[group.ravel()]


def choose(places, alike, useful):
    """Keeps every useful outline, and fills up at random, where rarer shapes are likelier to stay."""
    order = np.random.default_rng(1).exponential(size=len(places)) * alike**0.75
    order[[place.osm in useful for place in places]] = 0
    return [places[i] for i in np.sort(np.argsort(order)[:OUTLINES_ON_SITE])]


# Kinds


def find_kinds(folder, places):
    """What each place is, one of KINDS."""
    labels = {}
    for line in read_text(folder / 'labels.tsv.gz').splitlines()[1:]:
        address, words = line.split('\t')
        labels[osm_number(address)] = set(words.split())
    return [
        building_kind(labels.get(place.osm, set())) if place.source in ('famous', 'building') else place.source
        for place in places
    ]


def building_kind(labels):
    for kind, fitting in BUILDING_LABELS:
        if not labels.isdisjoint(fitting.split()):
            return kind
    return 'building'


# Towns


def nearest_towns(folder, places):
    """The name of the town closest to each place. Empty if there is none nearby."""
    names, positions = [], []
    for line in read_text(folder / 'towns.tsv.gz').split('\n')[1:]:
        if not line:
            continue
        _, name, english_name, _, geometry = line.split('\t')
        position = re.search(r'(-?[\d.]+) (-?[\d.]+)', geometry)
        if position:
            names.append(unquote(english_name) or unquote(name))
            positions.append((float(position[1]), float(position[2])))

    index = cv2.flann_Index(on_globe(np.array(positions)), {'algorithm': 1, 'trees': 4})
    here = np.array([(place.outline.longitude, place.outline.latitude) for place in places])
    nearest, squared_distances = index.knnSearch(on_globe(here), 1, params={'checks': 128})
    limit = (FURTHEST_TOWN / EARTH_RADIUS) ** 2
    return [
        names[town] if distance < limit else ''
        for town, distance in zip(nearest[:, 0], squared_distances[:, 0])
    ]


def on_globe(positions):
    """Longitudes and latitudes as points on a ball, where straight-line distances work everywhere."""
    longitude, latitude = np.radians(positions).T
    x = np.cos(latitude) * np.cos(longitude)
    y = np.cos(latitude) * np.sin(longitude)
    return np.stack([x, y, np.sin(latitude)], axis=1).astype('f4')


# Writing


def write_files(places, kinds, towns):
    names, name_numbers = number_texts([place.name for place in places])
    wikis, wiki_numbers = number_texts([place.wikipedia for place in places])
    town_names, town_numbers = number_texts(towns)

    def column(values, number_type):
        return np.array(list(values), number_type)

    # One column after another. The page reads them in the same order.
    columns = [
        column((place.osm for place in places), 'i4'),
        ten_millionths(place.outline.longitude for place in places),
        ten_millionths(place.outline.latitude for place in places),
        column((place.outline.size for place in places), 'f4'),
        column(name_numbers, 'u4'),
        column(wiki_numbers, 'u4'),
        column(town_numbers, 'u2'),
        column(map(KINDS.index, kinds), 'u1'),
        bends(column((place.outline.points for place in places), int)),
    ]
    details = {
        'count': len(places),
        'points': POINTS,
        'types': KINDS,
        'places': town_names,
        'names': names,
        'wikis': wikis,
    }
    write_zipped('data/shapes.bin', b''.join(column.tobytes() for column in columns))
    write_zipped(
        'data/names.bin', json.dumps(details, ensure_ascii=False, separators=(',', ':')).encode()
    )


def number_texts(texts):
    """Every different text once, and for each of `texts` its number in that list. 0 is no text."""
    unique = [''] + sorted({text for text in texts if text})
    numbers = {text: number for number, text in enumerate(unique)}
    return unique, [numbers[text] for text in texts]


def ten_millionths(degrees):
    return np.round(np.array(list(degrees), 'f8') * 1e7).astype('i4')


def bends(points):
    """Changes of direction, which zip far smaller than positions: every first x, every second x and so on, then y."""
    steps = np.diff(points, axis=1, prepend=0)
    changes = np.diff(steps, axis=1, prepend=0) & 255
    return np.ascontiguousarray(changes.transpose(2, 1, 0).astype('u1'))


def write_zipped(path, contents):
    size = Path(path).write_bytes(gzip.compress(contents, 9, mtime=0))
    print(f'{path}: {size / 1e6:.1f} MB')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
