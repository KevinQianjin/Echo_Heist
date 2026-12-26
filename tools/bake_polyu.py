"""Bake a small, offline OSM geometry layer. See THIRD_PARTY_NOTICES.md.
python tools/bake_polyu.py hong-kong-latest.osm.pbf dist/polyu-geo.js
"""
import json
import sys
from pathlib import Path

import osmium as osm
from shapely.geometry import Polygon, LineString, box

# OSM ways, campus codes and assumed levels for buildings with missing data.
# Core codes distinguish lift towers from their adjoining wings.
codes = {
    121554917:"M", 121554925:"B", 121554927:"J", 121554929:"Q", 121554931:"U",
    121554933:"T", 121554935:"E", 121554936:"S", 121554938:"C", 121554940:"P",
    121554942:"H", 121554944:"D", 121554947:"F", 121554948:"G", 121554950:"R",
    121554952:"A", 184551440:"L", 184551727:"Y", 184551728:"JC", 193047642:"Z",
    220428422:"W", 223300947:"LP", 223300948:"LT", 223300949:"QT", 223300950:"PQ",
    223300951:"ST", 223300952:"Realink", 223300953:"TU", 223300954:"M2",
    223305768:"QR", 223305769:"S-Block", 223305770:"R-Block", 232267271:"BC",
    232267272:"CD", 232267273:"EF", 232267274:"FJ", 232267275:"A-Block",
    232267276:"AG", 232267277:"FSC", 232267278:"GH-A", 232267279:"GH",
    232267281:"DE", 232267283:"VS", 232267284:"HJ", 232267285:"CF",
    232267287:"V", 232267291:"Pool", 232874902:"N", 569218714:"X", 575344542:"I",
    1492140378:"Hub", 1492205407:"Ho", 236028367:"House", 186997755:"ICON",
    236028374:"Hotel", 236028379:"HotelBase", 1294954758:"V1", 1294954761:"V2",
    1294954762:"V3", 1294954763:"V4"
}
extra = {"L":7, "Y":12, "Z":13, "GH-A":3, "N":5, "X":5, "I":2, "Pool":0}
sites = {40271698:"main", 121554924:"annex", 322833248:"north",
         1424958653:"track", 1424958654:"trackN"}
zone = box(-565, -580, 560, 595)
campus = {}
land = {}
roads = []
blocks = []

def pt(n):
    return (round((n.lon-114.17975)*103040, 1), round((22.3048-n.lat)*110740, 1))

def outline(poly, precision):
    return [v for p in list(poly.simplify(precision).exterior.coords)[:-1] for v in p]

ways = osm.FileProcessor(sys.argv[1]).with_locations().with_filter(osm.filter.EntityFilter(osm.osm.WAY))
for w in ways:
    tags = w.tags
    if not (w.id in codes or w.id in sites or 'building' in tags or 'highway' in tags):
        continue
    if not len(w.nodes) or not w.nodes[0].location.valid():
        continue
    x, z = pt(w.nodes[0])
    if abs(x) > 1000 or abs(z) > 1000 or not all(n.location.valid() for n in w.nodes):
        continue
    ring = [pt(n) for n in w.nodes]
    if w.id in sites:
        land[sites[w.id]] = outline(Polygon(ring), .25)
    elif w.id in codes:
        code = codes[w.id]
        levels = int(tags.get("building:levels", str(extra.get(code, 1))))
        campus[code] = [levels, outline(Polygon(ring), .35)]
    elif tags.get('highway') in ('trunk','primary','secondary','motorway','tertiary','motorway_link','trunk_link') and not tags.get('tunnel'):
        path = LineString(ring).simplify(1.5)
        if path.intersects(zone):
            roads.append([v for p in path.coords for v in p])
    elif w.is_closed() and len(ring) >= 4 and tags.get('building') not in (None,'roof'):
        poly = Polygon(ring)
        if poly.area < 310 or not zone.contains(poly.centroid):
            continue
        try:
            height = round(float(tags.get('height','0')) or float(tags.get('building:levels','0'))*3.4)
        except ValueError:
            height = 0
        blocks.append([height, outline(poly, 4)])
missing = set(codes.values())-campus.keys()
if missing:
    raise RuntimeError("Review updated OSM ways before replacing the layer: "+str(missing))
data = dict(campus=campus, land=land, roads=roads, blocks=blocks)
Path(sys.argv[2]).write_text("/* © OpenStreetMap contributors · ODbL 1.0 · https://www.openstreetmap.org/copyright */\n"
   "globalThis.PolyUGeo="+json.dumps(data, separators=(',',':')).replace(".0,",",").replace(".0]","]")+";\n")
print(len(campus), "campus outlines,", len(blocks), "context buildings,", len(roads), "roads")
