# Trip file format (`trip-planner/1`)

A trip file is a small JSON file, usually named `<trip-id>.trip.json`. Tripster reads it when you upload or paste it on the home page, or when someone opens a shared trip link. Uploading a file with the same `id` updates that trip.

Full example: [`examples/porto-lisbon-2027.trip.json`](../examples/porto-lisbon-2027.trip.json). The easiest way to make one is the prompt in [`ai-prompt.md`](ai-prompt.md).

## Top level

| Field | Required | Meaning |
|---|---|---|
| `format` | yes | Always `"trip-planner/1"` |
| `id` | yes | Lowercase words with dashes, ending in the year: `porto-lisbon-2027` |
| `title` | yes | Trip name |
| `start`, `end` | yes | `YYYY-MM-DD` |
| `days` | yes | List of days (can be empty) |
| `tagline` | | One line about the trip |
| `region` | | Country name, e.g. `"Portugal"`. Sharpens Explore links, enables Discover and official warnings. |
| `travellers` | | List of names |
| `currency` | | e.g. `"GBP"`, used for costs |
| `daylight` | | `{ "sunrise": "06:35", "sunset": "20:40", "note": "" }`, colours the timeline |
| `basemap` | | Optional map image: `{ "src", "width", "height", "bounds": { "west", "east", "north", "south" } }` in Web Mercator. Without it Tripster draws a grid map. |
| `places` | | Object of places keyed by a short CAPS key |
| `stays`, `transport`, `bookings` | | Lists, see below |
| `checklist`, `notes`, `links` | | Packing list, tips, useful websites |
| `guide` | | `{ "title", "html", "source" }`: saved "Getting around" text (set by the trip builder) |

## places

```json
"places": {
  "LIVRARIA": { "name": "Livraria Lello", "lat": 41.1469, "lon": -8.6149 },
  "COIMBRA":  { "name": "Coimbra", "lat": 40.2033, "lon": -8.4103, "waypoint": true }
}
```
Every place needs real `lat` and `lon`. `waypoint: true` marks towns that only shape a driving route: they get no label and no weather card. Optional `area` (e.g. `"Porto, Portugal"`).

## days

```json
{ "date": "2027-05-02", "title": "Old Porto", "color": "#0B5F73", "stay": "porto-hotel",
  "route": ["HOTEL", "LIVRARIA"],
  "steps": [
    { "time": "09:30", "title": "Hotel", "place": "HOTEL", "next": "Walk 15 min" },
    { "time": "10:00", "title": "Livraria Lello", "place": "LIVRARIA", "booking": "lello", "note": "Arrive early" }
  ] }
```
`steps[].place` points at a place key; `booking` points at a booking or transport id; `next` says how to reach the following step. `route` (up to 10 places) drives the map line and the *Open the day in Google Maps* button; without it the steps are used. `stay` points at a stay id.

## stays, transport, bookings

Each has an `id` and a `status` of `todo`, `booked`, `paid` or `optional`.

- **stays:** `name`, `address`, `place`, `checkIn`, `checkOut` (`YYYY-MM-DD` or `YYYY-MM-DDTHH:MM`), `host`, `via`, `ref`, `cost` (number), `cancellation`, `notes`
- **transport:** `kind` (`flight`, `car`, `train`, `ferry`, `bus`), `title`, `provider`, `at`, `until`, `pickup`, `dropoff` (place keys), `ref`, `notes`
- **bookings:** `title`, `provider`, `date`, `time`, `people`, `where`, `url` (the official booking page; without one Tripster offers a search to find where to book), `cost`, `bookBy` (deadline), `ref`, `notes`, `options` (other choices, each `{title, url, note}`, e.g. other restaurants for a dinner). Give `status: "optional"` to anything that's a nice-to-have: it is listed under *Optional extras* instead of the plan.

Shared files may also carry `packed` (list of checklist ids already ticked).

## extras

Optional things that aren't in the day plans. Shown under *Optional extras* on the Overview, each with an *Add to day* button.

```json
"extras": [
  { "id": "langoustine", "title": "Langoustine dinner in Höfn", "when": "29 Dec, after the ice cave", "date": "2026-12-29", "time": "17:15",
    "notes": "Walk-in only.", "url": "http://www.pakkhus.is", "place": "HOFN" }
]
```

`id` and `title` are required. `date` preselects the day, `time` places it in the day, `place` puts it on the map.

## getaround

How to get in and around each town you stay in. Shown on the Overview under *Getting around*, next to Wikivoyage's guide for that town. Every field except `city` is optional.

```json
"getaround": [
  { "city": "Porto", "lat": 41.1496, "lon": -8.611,
    "fromAirport": [{ "mode": "metro", "how": "Line E to Trindade", "mins": 35, "cost": "€2.60" }],
    "pass": { "name": "Andante card", "where": "Metro machines", "tip": "Load a 24 h Tour pass" },
    "apps": ["Bolt", "Uber", "Metro do Porto"],
    "tips": ["The centre is steep: wear shoes with grip"],
    "avoid": ["Driving in the old centre"] }
]
```

`mode` picks the icon (metro, train, tram, bus, taxi, walk, ferry, car, bike, shuttle). Without `lat`/`lon` the city takes its stay's position.

## dishes

What to eat and where. Shown in Explore under *Eat like a local*, ahead of the country's best-known dishes from Wikidata.

```json
"dishes": [
  { "name": "Francesinha", "what": "Layered meat sandwich in beer-tomato sauce", "veg": false, "kind": "dish", "city": "Porto",
    "where": [{ "name": "Café Santiago", "lat": 41.1466, "lon": -8.6067, "why": "The classic", "price": "€€", "url": "" }] }
]
```

`kind` is `dish`, `sweet`, `drink` or `cheese`. `veg` hides the dish when *Hide meat and fish* is on. Each place in `where` with `lat`/`lon` shows how far it is from that day's stops and gets an *Add to a day* button.

## services

Fuel stations, supermarkets and places to eat along the route. On each day's map they show as coloured dots (orange fuel, green groceries, purple food) that you can switch on and off, with a list under the map in driving order and a warning when the longest stretch without fuel is 60 km or more.

Tripster also looks up the same kinds of places along each day's road from OpenStreetMap and keeps them on the device, so they work without signal once *Save maps for offline* has run. Your own entries are marked *Trip pick* and win over a nearby OpenStreetMap match.

```json
"servicesNote": "Holiday hours: many shops close early on 24 and 31 Dec.",
"services": [
  { "kind": "fuel", "name": "N1 Vík", "lat": 63.4178, "lon": -19.0013,
    "hours": "24/7 pumps", "note": "Last fuel for 70 km", "days": ["2026-12-29"] },
  { "kind": "grocery", "name": "Krónan Vík", "lat": 63.4175, "lon": -18.9991, "hours": "09:00–21:00" },
  { "kind": "food", "name": "Halldórskaffi", "lat": 63.4176, "lon": -19.0140,
    "cuisine": "Icelandic", "url": "https://www.halldorskaffi.is/" }
]
```

`kind` is `fuel`, `grocery` or `food`. Optional: `hours`, `note`, `brand`, `cuisine`, `url`, `phone`, and `days` (the dates it shows on). Without `days`, an entry shows on any day whose road passes within 2 km of it.

## checklist, notes, links

```json
"checklist": [{ "id": "passport", "title": "Passports", "group": "Documents" }],
"notes": [{ "title": "Emergency", "body": "Call 112." }],
"links": [{ "title": "Weather", "url": "https://www.ipma.pt/en/" }]
```
