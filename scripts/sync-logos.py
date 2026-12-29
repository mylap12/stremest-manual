#!/usr/bin/env python3
"""Build the local league and team logo library.

League marks come from ESPN's public logo CDN (official marks) or the supplied
StreamEast artwork for category icons. Team marks are resolved from ESPN's
public team directories, downloaded once and stored locally as small 160px WebP
files. Nothing is ever hot-linked from ReedStreams or its API at runtime.

Run from the project root:  python scripts/sync-logos.py
"""
from __future__ import annotations

import difflib
import io
import json
import re
import sys
import time
import unicodedata
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
LEAGUE_DIR = PUBLIC / "logos" / "leagues"
TEAM_DIR = PUBLIC / "logos" / "teams"
OLD_IMG = Path(r"C:\Users\AJ\Desktop\Streameast\dq-content\themes\themes1\img")
SNAPSHOT = ROOT / "src" / "data" / "last-good.json"
TEAMS_JSON = ROOT / "src" / "data" / "teams.json"
UA = "Mozilla/5.0"
ESPN_CDN = "https://a.espncdn.com/i/teamlogos/leagues/500/"

LEAGUE_DOWNLOADS = {
    "nfl": "nfl.png",
    "nba": "nba.png",
    "nhl": "nhl.png",
    "mlb": "mlb.png",
    "wnba": "wnba.png",
    "f1": "f1.png",
    "ufc-mma": "ufc.png",
    "wwe": "wwe.png",
    "aew": "aew.png",
}

ESPN_TEAM_ENDPOINTS = {
    "nfl": "https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams?limit=40",
    "nba": "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams?limit=40",
    "nhl": "https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/teams?limit=40",
    "mlb": "https://site.api.espn.com/apis/site/v2/sports/baseball/mlb/teams?limit=40",
    "wnba": "https://site.api.espn.com/apis/site/v2/sports/basketball/wnba/teams?limit=40",
    "cfb": "https://site.api.espn.com/apis/site/v2/sports/football/college-football/teams?limit=1000",
    "ncaab": "https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/teams?limit=1000",
    "nbl": "https://site.api.espn.com/apis/site/v2/sports/basketball/nbl/teams",
    "eng.1": "https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/teams",
    "esp.1": "https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1/teams",
    "ita.1": "https://site.api.espn.com/apis/site/v2/sports/soccer/ita.1/teams",
    "fra.1": "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/teams",
    "ger.1": "https://site.api.espn.com/apis/site/v2/sports/soccer/ger.1/teams",
    "usa.1": "https://site.api.espn.com/apis/site/v2/sports/soccer/usa.1/teams",
    "uefa.champions": "https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/teams",
}

# Full leagues keep every team locally so future fixtures resolve immediately.
FULL_LEAGUES = {"nfl", "nba", "nhl", "mlb", "wnba", "nbl"}

FEED_TO_ESPN_LEAGUE = {
    "nfl": ["nfl"],
    "nba": ["nba"],
    "nhl": ["nhl"],
    "mlb": ["mlb"],
    "wnba": ["wnba"],
    "college-football": ["cfb"],
    "ncaa-football": ["cfb"],
    "cfb": ["cfb"],
    "college-basketball": ["ncaab"],
    "ncaab": ["ncaab"],
    "nbl": ["nbl"],
    "premier-league": ["eng.1"],
    "laliga": ["esp.1"],
    "la-liga": ["esp.1"],
    "serie-a": ["ita.1"],
    "ligue-1": ["fra.1"],
    "bundesliga": ["ger.1"],
    "mls": ["usa.1"],
    "champions-league": ["uefa.champions"],
}

SOCCER_KEYS = ["eng.1", "esp.1", "ita.1", "fra.1", "ger.1", "usa.1", "uefa.champions"]

# Feed-title spelling -> ESPN displayName (extend here if the feed introduces a
# new spelling and fuzzy matching cannot resolve it safely).
MANUAL_ALIASES = {
    "Seattle U Redhawks": "Seattle Redhawks",
    "LSU New Orleans Privateers": "New Orleans Privateers",
    "Long Island University Sharks": "LIU Sharks",
    "Deportivo": "Deportivo La Coruña",
    "Real Sociedad": "Real Sociedad",
    "Racing Santander": "Racing Santander",
    "Le Mans": "Le Mans",
    "Paris FC": "Paris FC",
    "Stade Rennais": "Rennes",
    "AJ Auxerre": "Auxerre",
    "AS Monaco": "Monaco",
    "Inter Milan": "Inter Milan",
    "AC Milan": "AC Milan",
    "AS Roma": "AS Roma",
}


def fetch_bytes(url: str, timeout: int = 30) -> bytes:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": UA,
            "Accept": "application/json, image/png, image/*;q=0.8, */*;q=0.5",
            "Referer": "https://www.espn.com/",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as response:
        return response.read()


def norm_name(value: str) -> str:
    value = value.lower().replace("&", " and ")
    value = unicodedata.normalize("NFKD", value)
    value = "".join(ch for ch in value if not unicodedata.combining(ch))
    value = re.sub(r"[^a-z0-9]+", " ", value)
    return re.sub(r"\s+", " ", value).strip()


def to_webp_square(data: bytes, out: Path, size: int = 160, padding: int = 8) -> None:
    image = Image.open(io.BytesIO(data)).convert("RGBA")
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    max_side = size - padding * 2
    image.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
    x = (size - image.width) // 2
    y = (size - image.height) // 2
    canvas.alpha_composite(image, (x, y))
    out.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out, "WEBP", quality=88, method=6)


def build_league_logos() -> None:
    LEAGUE_DIR.mkdir(parents=True, exist_ok=True)
    for slug, filename in LEAGUE_DOWNLOADS.items():
        out = LEAGUE_DIR / f"{slug}.webp"
        try:
            data = fetch_bytes(ESPN_CDN + filename)
            to_webp_square(data, out, size=256, padding=14)
            print(f"league logo: {slug} ({out.stat().st_size // 1024} KB)")
        except Exception as exc:  # noqa: BLE001
            print(f"WARN league logo {slug}: {exc}", file=sys.stderr)
        time.sleep(0.15)

    # Category icons / NCAA mark from the supplied StreamEast artwork.
    supplied = {
        "cfb": "698.png",
        "ncaab": "698.png",
        "soccer": "soccer.png",
        "boxing": "3aqk6js.webp",
    }
    for slug, filename in supplied.items():
        source = OLD_IMG / filename
        if source.exists():
            to_webp_square(source.read_bytes(), LEAGUE_DIR / f"{slug}.webp", size=256, padding=14)
            print(f"league logo: {slug} (from supplied {filename})")
        else:
            print(f"WARN supplied logo missing for {slug}: {source}", file=sys.stderr)


def load_espn_teams() -> dict[str, list[dict]]:
    result: dict[str, list[dict]] = {}
    for league_key, url in ESPN_TEAM_ENDPOINTS.items():
        try:
            payload = json.loads(fetch_bytes(url))
            teams = payload["sports"][0]["leagues"][0]["teams"]
            parsed = []
            for entry in teams:
                team = entry.get("team", entry)
                logos = team.get("logos") or []
                logo_url = logos[0].get("href") if logos else None
                if not team.get("displayName") or not logo_url:
                    continue
                names = [
                    team.get("displayName", ""),
                    team.get("shortDisplayName", ""),
                    team.get("name", ""),
                    team.get("location", ""),
                    team.get("nickname", ""),
                ]
                parsed.append(
                    {
                        "displayName": team["displayName"],
                        "names": [n for n in names if n],
                        "abbreviation": team.get("abbreviation", ""),
                        "logoUrl": logo_url,
                        "league": league_key,
                    }
                )
            result[league_key] = parsed
            print(f"ESPN directory: {league_key} -> {len(parsed)} teams")
        except Exception as exc:  # noqa: BLE001
            result[league_key] = []
            print(f"WARN ESPN directory {league_key}: {exc}", file=sys.stderr)
    return result


def find_team(feed_name: str, league_keys: list[str], catalog: dict[str, list[dict]]) -> tuple[dict | None, float]:
    wanted = norm_name(feed_name)
    manual = MANUAL_ALIASES.get(feed_name)
    keys = league_keys or list(catalog.keys())
    candidates: list[dict] = []
    for key in keys:
        candidates.extend(catalog.get(key, []))
    if league_keys and keys != SOCCER_KEYS:
        # Some competitions (e.g. Champions League) draw clubs from domestic
        # leagues, so widen the search to all soccer directories.
        if any(k in SOCCER_KEYS for k in keys):
            for key in SOCCER_KEYS:
                if key not in keys:
                    candidates.extend(catalog.get(key, []))
    elif not league_keys:
        candidates = [team for teams in catalog.values() for team in teams]

    # Exact matches first.
    for team in candidates:
        if manual and team["displayName"] == manual:
            return team, 1.0
        if norm_name(team["displayName"]) == wanted:
            return team, 1.0
    for team in candidates:
        for alias in team["names"][1:]:
            if len(norm_name(alias)) >= 5 and norm_name(alias) == wanted:
                return team, 0.99

    # Conservative fuzzy matching for spelling differences.
    best: tuple[dict | None, float] = (None, 0.0)
    for team in candidates:
        score = difflib.SequenceMatcher(None, wanted, norm_name(team["displayName"])).ratio()
        if score > best[1]:
            best = (team, score)
    if best[1] >= 0.86:
        return best
    return None, best[1]


def build_team_logos() -> None:
    catalog = load_espn_teams()
    TEAM_DIR.mkdir(parents=True, exist_ok=True)

    feed = json.loads(SNAPSHOT.read_text(encoding="utf-8"))
    feed_participants: dict[str, set[str]] = {}
    for match in feed:
        title = match.get("title", "")
        parts = re.split(r"\s+(?:vs\.?|at)\s+", title, maxsplit=1, flags=re.I)
        if len(parts) != 2:
            continue
        league_id = str(match.get("league_id", "")).lower()
        league_keys = FEED_TO_ESPN_LEAGUE.get(league_id)
        if league_keys is None:
            continue
        for participant in parts:
            participant = participant.strip()
            if participant:
                feed_participants.setdefault(league_keys[0], set()).add(participant)

    # Teams to include: every team of full pro leagues + current feed participants
    # in college and soccer competitions.
    selected: dict[tuple[str, str], dict] = {}
    for league_key in FULL_LEAGUES:
        for team in catalog.get(league_key, []):
            selected[(league_key, team["displayName"])] = team

    unmatched: list[str] = []
    for first_key, names in sorted(feed_participants.items()):
        for name in sorted(names):
            if first_key in FULL_LEAGUES:
                # Already included; make sure feed spelling maps through later aliases.
                continue
            lookup_keys = SOCCER_KEYS if first_key in SOCCER_KEYS else [first_key]
            team, score = find_team(name, lookup_keys, catalog)
            if team:
                selected[(team["league"], team["displayName"])] = team
            else:
                unmatched.append(f"{first_key}: {name} (best score {score:.2f})")

    aliases: dict[str, str] = {}
    downloaded: set[str] = set()
    failed_downloads: list[str] = []

    def register(team: dict, extra_names: list[str] | None = None) -> str:
        slug = f"{team['league'].replace('.', '-')}-{norm_name(team['displayName']).replace(' ', '-')}"
        path = f"/logos/teams/{slug}.webp"
        out = PUBLIC / path.lstrip("/")
        if slug not in downloaded:
            try:
                to_webp_square(fetch_bytes(team["logoUrl"]), out, size=160, padding=10)
                downloaded.add(slug)
            except Exception as exc:  # noqa: BLE001
                failed_downloads.append(f"{team['displayName']}: {exc}")
                return ""
        names = list(team["names"]) + ([team["abbreviation"]] if team.get("abbreviation") else []) + (extra_names or [])
        for alias in names:
            key = norm_name(alias)
            if key and (key not in aliases or len(key) > len(alias)):
                aliases.setdefault(key, path)
        return path

    # Register selected teams (including full pro leagues).
    for team in selected.values():
        register(team)

    # Register feed spellings as aliases of the resolved team.
    for first_key, names in feed_participants.items():
        lookup_keys = SOCCER_KEYS if first_key in SOCCER_KEYS else [first_key]
        if first_key in FULL_LEAGUES:
            lookup_keys = [first_key]
        for name in names:
            team, _score = find_team(name, lookup_keys, catalog)
            if team:
                register(team, [name])

    # Deduplicate and save the alias -> local path map.
    clean_aliases = {key: aliases[key] for key in sorted(aliases)}
    TEAMS_JSON.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(
        {"aliases": clean_aliases, "generatedFrom": "ESPN public team directories"},
        indent=1,
        ensure_ascii=False,
    ) + "\n"
    TEAMS_JSON.write_text(payload, encoding="utf-8", newline="\n")
    public_copy = PUBLIC / "data" / "teams.json"
    public_copy.parent.mkdir(parents=True, exist_ok=True)
    public_copy.write_text(payload, encoding="utf-8", newline="\n")

    print(f"Team logos stored: {len(downloaded)} files")
    print(f"Alias keys: {len(clean_aliases)} -> {TEAMS_JSON.relative_to(ROOT)}")
    if failed_downloads:
        print("Failed downloads:", *failed_downloads, sep="\n  ", file=sys.stderr)
    if unmatched:
        print("Feed names without a resolved logo (initials badge fallback):", *unmatched, sep="\n  ")


if __name__ == "__main__":
    build_league_logos()
    build_team_logos()
