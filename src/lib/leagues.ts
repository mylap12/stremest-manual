/**
 * Fixed league pages. Order here controls navigation, the homepage grid and
 * the league directory. Every competition returned by the feed is assigned to
 * exactly one of these pages (with "other" as the catch-all) so match
 * breadcrumbs always have a real parent page.
 */
export type LeagueSlug =
  | "nfl"
  | "nba"
  | "nhl"
  | "mlb"
  | "cfb"
  | "soccer"
  | "ufc-mma"
  | "boxing"
  | "wwe"
  | "f1"
  | "wnba"
  | "ncaab"
  | "aew"
  | "golf"
  | "tennis"
  | "other";

export interface LeagueFact {
  label: string;
  value: string;
}

export interface LeagueFaq {
  q: string;
  a: string;
}

export interface League {
  slug: LeagueSlug;
  name: string;
  navLabel: string;
  h1: string;
  title: string;
  description: string;
  sport: string;
  logo: string;
  logoAlt: string;
  /** Shown in hero quick navigation and the homepage league grid. */
  featured: boolean;
  /** Short label used on compact cards and the hero. */
  shortLabel: string;
  /** Former/alternate slugs redirected to this canonical page. */
  aliases: string[];
  intro: string[];
  facts: LeagueFact[];
  faqs: LeagueFaq[];
  emptyTitle: string;
  emptyText: string;
  searchTerms: string[];
}

export const LEAGUES: League[] = [
  {
    slug: "nfl",
    name: "NFL",
    navLabel: "NFL",
    shortLabel: "NFL",
    h1: "StreamEast NFL Live Streams & Schedule",
    title: "StreamEast NFL – Live NFL Streams & Today's Schedule",
    description:
      "See today's NFL schedule on StreamEast, with kickoff times, live status and stream sources for every listed pro football matchup.",
    sport: "American Football",
    logo: "/logos/leagues/nfl.webp",
    logoAlt: "NFL shield logo",
    featured: true,
    aliases: [],
    intro: [
      "StreamEast's NFL page puts every listed pro football matchup in one place. Check the kickoff time, see which games are live now and open a match page for available stream sources and backup servers.",
      "The NFL regular season runs from September through January, with games usually scheduled on Thursday, Sunday and Monday. The postseason leads to the conference championships and the Super Bowl. This page refreshes with the schedule feed, so only games currently carried by the feed are shown."
    ],
    facts: [
      { label: "Regular season", value: "September – January" },
      { label: "Main showcase", value: "Super Bowl" },
      { label: "Usual game days", value: "Thursday · Sunday · Monday" }
    ],
    faqs: [
      {
        q: "Where can I find today's NFL schedule on StreamEast?",
        a: "Every NFL matchup currently in the schedule feed appears on this page with its Eastern Time kickoff, live status and a link to the match page. Use the Live and Upcoming filters to narrow the list."
      },
      {
        q: "What time do NFL games start?",
        a: "Kickoff times vary by week. Each listing shows the start time in Eastern Time (ET), and match pages include a live countdown before kickoff."
      },
      {
        q: "Can I change servers if an NFL stream is not working?",
        a: "Yes. When more than one source is available for a game, the match page lists each server beneath the player. Choose another server or reload the player if the first source lags or fails."
      }
    ],
    emptyTitle: "No NFL games are listed right now",
    emptyText:
      "The schedule feed does not currently include an NFL matchup. Check the Live and Upcoming pages or return closer to the next kickoff.",
    searchTerms: ["nfl", "football", "super bowl", "nfl playoffs", "american football"]
  },
  {
    slug: "nba",
    name: "NBA",
    navLabel: "NBA",
    shortLabel: "NBA",
    h1: "StreamEast NBA Live Streams & Schedule",
    title: "StreamEast NBA – Live NBA Streams & Today's Schedule",
    description:
      "Browse the NBA schedule on StreamEast with game times, live scores when available and stream sources for each listed basketball matchup.",
    sport: "Basketball",
    logo: "/logos/leagues/nba.webp",
    logoAlt: "NBA logo",
    featured: true,
    aliases: [],
    intro: [
      "Follow the NBA on StreamEast with a clear list of live and upcoming games. Each matchup shows its start time, current status and a link to the match page, where you can pick from the available stream sources.",
      "The NBA regular season typically runs from October through April, followed by the play-in tournament, the NBA Playoffs and the NBA Finals. Use the filters to focus on what is live now or what is coming up next."
    ],
    facts: [
      { label: "Regular season", value: "October – April" },
      { label: "Postseason", value: "Play-In · Playoffs · Finals" },
      { label: "Typical tip-off window", value: "Evening ET, some matinees" }
    ],
    faqs: [
      {
        q: "How do I watch an NBA game on StreamEast?",
        a: "Select a game from this page to open its match page. The player offers the stream sources that are available for that matchup, with server buttons for switching if a backup exists."
      },
      {
        q: "Does StreamEast show NBA scores?",
        a: "Live scores and a game clock are displayed when the schedule feed supplies them. If score data is missing, the page still shows whether the game is upcoming, live or finished."
      },
      {
        q: "Are WNBA games listed on this page?",
        a: "No. WNBA fixtures have their own dedicated WNBA page, while this page is reserved for NBA games."
      }
    ],
    emptyTitle: "No NBA games are listed right now",
    emptyText:
      "The schedule feed does not currently include an NBA game. Check back later or browse the Live and Upcoming pages for other sports.",
    searchTerms: ["nba", "basketball", "los angeles lakers", "boston celtics", "nba finals"]
  },
  {
    slug: "nhl",
    name: "NHL",
    navLabel: "NHL",
    shortLabel: "NHL",
    h1: "StreamEast NHL Live Streams & Schedule",
    title: "StreamEast NHL – Live NHL Streams & Today's Schedule",
    description:
      "Check the NHL schedule on StreamEast for tonight's hockey matchups, start times in ET, live status and available stream sources.",
    sport: "Ice Hockey",
    logo: "/logos/leagues/nhl.webp",
    logoAlt: "NHL shield logo",
    featured: true,
    aliases: [],
    intro: [
      "StreamEast's NHL page collects the hockey games currently carried by the schedule feed. Browse by status, check the puck-drop time in Eastern Time and open any matchup for its stream sources.",
      "The NHL regular season usually starts in October and finishes in April, with the Stanley Cup Playoffs following through the spring. Game times and national broadcast windows change throughout the season, so the schedule board is the best place to confirm the next matchup."
    ],
    facts: [
      { label: "Regular season", value: "October – April" },
      { label: "Postseason", value: "Stanley Cup Playoffs" },
      { label: "Teams", value: "32 franchises across the U.S. and Canada" }
    ],
    faqs: [
      {
        q: "What time do NHL games start on StreamEast?",
        a: "Every game card shows its start time in Eastern Time (ET). Upcoming match pages also display a live countdown until puck drop."
      },
      {
        q: "Can I watch out-of-market NHL games?",
        a: "StreamEast lists the stream sources supplied by its feed for each matchup. Availability can vary by game and by source; the match page shows exactly what is listed for that event."
      },
      {
        q: "Why does the NHL page sometimes show no games?",
        a: "The page only displays games currently present in the schedule feed. During off-hours or the offseason the list can be empty, even though the page remains available for the next slate."
      }
    ],
    emptyTitle: "No NHL games are listed right now",
    emptyText:
      "There are no hockey matchups in the schedule feed at the moment. Try the Live or Upcoming pages, or check back before the next puck drop.",
    searchTerms: ["nhl", "hockey", "ice hockey", "stanley cup", "edmonton oilers"]
  },
  {
    slug: "mlb",
    name: "MLB",
    navLabel: "MLB",
    shortLabel: "MLB",
    h1: "StreamEast MLB Live Streams & Schedule",
    title: "StreamEast MLB – Live MLB Streams & Today's Schedule",
    description:
      "Follow Major League Baseball on StreamEast with today's MLB games, first-pitch times in ET, live status and match stream sources.",
    sport: "Baseball",
    logo: "/logos/leagues/mlb.webp",
    logoAlt: "Major League Baseball logo",
    featured: true,
    aliases: [],
    intro: [
      "Find today's Major League Baseball games on StreamEast. The board shows each matchup with its first-pitch time, live or final status and a direct link to the match page and its available stream sources.",
      "The MLB regular season generally runs from late March or April through September, followed by the postseason and the World Series. With series almost every day during the season, the Live and Upcoming filters make it easy to find the next game."
    ],
    facts: [
      { label: "Regular season", value: "Late March/April – September" },
      { label: "Postseason", value: "October, ending with the World Series" },
      { label: "Schedule rhythm", value: "Daily series during the season" }
    ],
    faqs: [
      {
        q: "Where can I see today's MLB schedule?",
        a: "This page lists every MLB game currently in the StreamEast schedule feed, grouped by status. Use the All, Live, Upcoming and Final filters to find the game you want."
      },
      {
        q: "What does the start time mean on an MLB listing?",
        a: "It is the scheduled first pitch converted to Eastern Time (ET). If the feed updates a start time, the page reflects the new time after its next refresh."
      },
      {
        q: "Does StreamEast list MLB scores?",
        a: "Scores appear when they are included in the feed data. If a score has not been supplied, the match card still shows the game status and scheduled start."
      }
    ],
    emptyTitle: "No MLB games are listed right now",
    emptyText:
      "The schedule feed has no baseball matchups at the moment. Check the Live and Upcoming pages or come back before the next first pitch.",
    searchTerms: ["mlb", "baseball", "world series", "new york yankees", "los angeles dodgers"]
  },
  {
    slug: "cfb",
    name: "College Football",
    navLabel: "CFB",
    shortLabel: "CFB / NCAAF",
    h1: "StreamEast College Football (CFB / NCAAF) Streams & Schedule",
    title: "StreamEast College Football – CFB & NCAAF Schedule",
    description:
      "Follow college football on StreamEast. See CFB and NCAAF matchups, kickoff times in ET, live status and stream sources for ranked teams and rivals.",
    sport: "College Football",
    logo: "/logos/leagues/cfb.webp",
    logoAlt: "NCAA college sports logo",
    featured: true,
    aliases: ["ncaaf", "college-football", "ncaa"],
    intro: [
      "StreamEast's college football page covers the CFB and NCAAF games included in our schedule feed, from regular-season Saturdays to conference championships, bowl season and the College Football Playoff.",
      "The season normally begins in late August or early September and finishes in January. Matchups are listed with Eastern Time kickoffs, live status and local team logos, and each game links to a match page with its available stream sources."
    ],
    facts: [
      { label: "Regular season", value: "Late August – early December" },
      { label: "Postseason", value: "Bowl games · College Football Playoff" },
      { label: "Usual game day", value: "Saturday, with weekday night games" }
    ],
    faqs: [
      {
        q: "Are CFB and NCAAF the same thing on StreamEast?",
        a: "Yes. CFB (college football) and NCAAF are two common names for the same college football schedule, so StreamEast lists both on this single page."
      },
      {
        q: "Which college football teams are shown?",
        a: "The page displays whichever teams are playing in the matchups currently returned by the schedule feed. Local team logos are matched by name and fall back to an initials badge when a logo is not available."
      },
      {
        q: "Can I see bowl games and playoff games here?",
        a: "Yes, when they are present in the feed. Postseason matchups appear alongside regular-season games and can be found using the Upcoming filter."
      }
    ],
    emptyTitle: "No college football games are listed right now",
    emptyText:
      "The feed has no CFB or NCAAF matchups at the moment. Check back during game week or explore the Live and Upcoming schedule.",
    searchTerms: ["cfb", "ncaaf", "college football", "ncaa football", "oregon ducks", "georgia bulldogs"]
  },
  {
    slug: "soccer",
    name: "Soccer",
    navLabel: "Soccer",
    shortLabel: "Soccer",
    h1: "StreamEast Soccer Live Streams & Schedule",
    title: "StreamEast Soccer – Live Football Streams & Fixtures",
    description:
      "Find live and upcoming soccer fixtures on StreamEast, including Premier League, La Liga, Serie A, Ligue 1 and more, with times in ET.",
    sport: "Soccer",
    logo: "/logos/leagues/soccer.webp",
    logoAlt: "Soccer ball icon",
    featured: true,
    aliases: ["football"],
    intro: [
      "StreamEast's soccer page brings together the domestic leagues, cup competitions and international fixtures that appear in our feed. Look for Premier League, La Liga, Serie A, Ligue 1 and other competitions, all with local club crests and Eastern Time kickoffs.",
      "Soccer runs throughout the year across different confederations, with European club leagues generally from August to May and international tournaments in the summer. Open any fixture to see its match page and the stream sources listed for it."
    ],
    facts: [
      { label: "European leagues", value: "August – May" },
      { label: "Major competitions", value: "Premier League · La Liga · Serie A · Ligue 1" },
      { label: "International windows", value: "Throughout the year" }
    ],
    faqs: [
      {
        q: "Which soccer leagues are covered on StreamEast?",
        a: "The page lists every soccer competition returned by the schedule feed. Coverage varies by date and can include major European leagues, cup fixtures and international matches."
      },
      {
        q: "What time are soccer kickoffs shown in?",
        a: "All listings use Eastern Time (ET) so fixtures from different countries are easy to compare. The match page shows the full date and kickoff time."
      },
      {
        q: "Why are club crests stored on StreamEast instead of loaded from the feed?",
        a: "Local crest files keep the schedule fast and consistent. They are served from the same fast static site as the rest of the page, and a clean initials badge is used if a club is not in the local library."
      }
    ],
    emptyTitle: "No soccer fixtures are listed right now",
    emptyText:
      "There are currently no soccer matches in the schedule feed. Check the Live or Upcoming page, or return when the next matchday begins.",
    searchTerms: ["soccer", "football", "premier league", "la liga", "serie a", "champions league", "real madrid", "arsenal"]
  },
  {
    slug: "ufc-mma",
    name: "UFC & MMA",
    navLabel: "UFC / MMA",
    shortLabel: "UFC / MMA",
    h1: "StreamEast UFC & MMA Live Streams & Fight Schedule",
    title: "StreamEast UFC & MMA – Live Fight Streams & Schedule",
    description:
      "Track UFC and MMA events on StreamEast with fight-card start times in ET, live status and available stream sources for each listed event.",
    sport: "Mixed Martial Arts",
    logo: "/logos/leagues/ufc-mma.webp",
    logoAlt: "UFC logo",
    featured: true,
    aliases: ["ufc", "mma"],
    intro: [
      "StreamEast's UFC and MMA page lists the fight cards currently carried by our schedule feed, including numbered UFC events and Fight Night cards when they are available. Each event shows its start time, status and a link to the match page.",
      "Unlike team sports, MMA events are usually listed as a full card rather than a single bout. Open an event to see the player, available servers and event details. Boxing and professional wrestling have separate pages."
    ],
    facts: [
      { label: "Schedule", value: "Year-round events" },
      { label: "Event types", value: "Numbered cards · Fight Nights" },
      { label: "Related pages", value: "Boxing · WWE · AEW" }
    ],
    faqs: [
      {
        q: "Does this page include UFC Fight Night events?",
        a: "Yes, whenever they are present in the schedule feed. Numbered UFC pay-per-view cards, Fight Night events and other MMA cards appear together on this page."
      },
      {
        q: "Where are boxing and WWE listed?",
        a: "Boxing, WWE and AEW each have their own dedicated pages. They are kept separate from UFC and MMA so each schedule stays focused on one combat-sport category."
      },
      {
        q: "What time does a UFC card start?",
        a: "The start time shown in ET is the time supplied by the feed for that event. Cards can have early prelims before the main broadcast, so check the event listing for the time you need."
      }
    ],
    emptyTitle: "No UFC or MMA events are listed right now",
    emptyText:
      "There are no fight cards in the schedule feed at the moment. Check the Upcoming page or return closer to the next event.",
    searchTerms: ["ufc", "mma", "fight night", "mixed martial arts", "ufc 300", "alex pereira"]
  },
  {
    slug: "boxing",
    name: "Boxing",
    navLabel: "Boxing",
    shortLabel: "Boxing",
    h1: "StreamEast Boxing Live Streams & Fight Schedule",
    title: "StreamEast Boxing – Live Boxing Streams & Fight Schedule",
    description:
      "Find upcoming and live boxing events on StreamEast with card start times in ET, event status and stream sources listed for each fight night.",
    sport: "Boxing",
    logo: "/logos/leagues/boxing.webp",
    logoAlt: "Boxing gloves icon",
    featured: true,
    aliases: [],
    intro: [
      "StreamEast's boxing page collects the boxing events that are currently part of the schedule feed. See each card's date, start time and live status, then open the event page to check the available stream sources.",
      "Boxing cards take place throughout the year across different promoters, broadcasters and weight classes. Because start times depend on the undercard and the broadcaster's main-event window, the ET time on each listing is the best single reference before the event begins."
    ],
    facts: [
      { label: "Schedule", value: "Year-round fight cards" },
      { label: "Formats", value: "Title fights · PPV cards · Prospects" },
      { label: "Time zone shown", value: "Eastern Time (ET)" }
    ],
    faqs: [
      {
        q: "How are boxing events listed on StreamEast?",
        a: "Each boxing card is listed as an event rather than separate undercard bouts. Select the event to open its page and see the stream sources that are available."
      },
      {
        q: "Why is the main-event time different from the listed start time?",
        a: "The listing uses the start time supplied by the feed, which is often when the broadcast begins. The main event can start later depending on the undercard."
      },
      {
        q: "Are UFC events on the boxing page?",
        a: "No. UFC and MMA events are listed on the UFC & MMA page, while WWE and AEW have their own wrestling pages."
      }
    ],
    emptyTitle: "No boxing cards are listed right now",
    emptyText:
      "There are no boxing events in the schedule feed at the moment. Check the Upcoming page or return closer to the next fight night.",
    searchTerms: ["boxing", "boxing stream", "title fight", "heavyweight", "fight card"]
  },
  {
    slug: "wwe",
    name: "WWE",
    navLabel: "WWE",
    shortLabel: "WWE",
    h1: "StreamEast WWE Live Streams & Event Schedule",
    title: "StreamEast WWE – Live WWE Streams & Event Schedule",
    description:
      "Follow WWE on StreamEast with listings for Raw, SmackDown, NXT and premium live events, including start times in ET and stream sources.",
    sport: "Professional Wrestling",
    logo: "/logos/leagues/wwe.webp",
    logoAlt: "WWE logo",
    featured: true,
    aliases: [],
    intro: [
      "StreamEast's WWE page lists the WWE shows and premium live events that are currently included in the schedule feed. Find weekly television episodes and major events with their start times in Eastern Time, live status and match-page links.",
      "WWE programming runs year-round. Weekly shows include Monday Night Raw, Friday Night SmackDown and NXT, while premium live events such as Royal Rumble, WrestleMania, SummerSlam and Survivor Series headline the calendar. Choose a listing to open its player page and available servers."
    ],
    facts: [
      { label: "Weekly shows", value: "Raw · SmackDown · NXT" },
      { label: "Signature events", value: "Royal Rumble · WrestleMania · SummerSlam · Survivor Series" },
      { label: "Schedule", value: "Year-round" }
    ],
    faqs: [
      {
        q: "Which WWE shows can appear on this page?",
        a: "The page displays any WWE episode or premium live event present in the schedule feed. Depending on the week, that can include Raw, SmackDown, NXT and major stadium or arena events."
      },
      {
        q: "Is AEW on the WWE page?",
        a: "No. AEW has a separate page, and TNA or other wrestling promotions are grouped under Other Sports unless a dedicated page is added later."
      },
      {
        q: "What time do WWE shows start?",
        a: "Start times vary by show and by time of year. Each listing shows the time in Eastern Time (ET) and upcoming event pages include a countdown."
      }
    ],
    emptyTitle: "No WWE shows are listed right now",
    emptyText:
      "The schedule feed does not currently include a WWE episode or event. Check the Upcoming page or return closer to showtime.",
    searchTerms: ["wwe", "raw", "smackdown", "wwe nxt", "wrestlemania", "royal rumble", "wrestling"]
  },
  {
    slug: "f1",
    name: "F1 & Motorsports",
    navLabel: "F1",
    shortLabel: "F1",
    h1: "StreamEast F1 & Motorsport Live Streams & Schedule",
    title: "StreamEast F1 – Live Formula 1 & Motorsport Schedule",
    description:
      "Follow Formula 1 and motorsport sessions on StreamEast with Grand Prix weekend times in ET, live status and stream sources for each listing.",
    sport: "Motorsport",
    logo: "/logos/leagues/f1.webp",
    logoAlt: "Formula 1 logo",
    featured: true,
    aliases: ["motorsports", "formula-1", "formula-one"],
    intro: [
      "StreamEast's F1 and motorsport page covers the Formula 1 sessions and other racing events that are present in the schedule feed. Grand Prix weekends can include practice, qualifying, sprints and the race itself, and other series may be listed when they are carried.",
      "The Formula 1 season usually runs from March to December across multiple continents, so session times vary widely. Every listing is shown in Eastern Time (ET), and the schedule board keeps upcoming sessions together with any live racing."
    ],
    facts: [
      { label: "F1 season", value: "March – December" },
      { label: "Weekend sessions", value: "Practice · Qualifying · Sprint · Grand Prix" },
      { label: "Other series", value: "Listed when carried by the feed" }
    ],
    faqs: [
      {
        q: "Are practice and qualifying shown as separate listings?",
        a: "When the feed supplies them as separate events, yes. Each session is listed with its own start time, so you can open the exact session you want to watch."
      },
      {
        q: "Does the F1 page include NASCAR or MotoGP?",
        a: "Motorsport events from other series are displayed here when they are present in the feed. The listing's own name and league label make it clear which series is racing."
      },
      {
        q: "Why do race times change from week to week?",
        a: "Grands Prix take place in different time zones. StreamEast converts every session to Eastern Time (ET) so you can compare the weekend schedule on one clock."
      }
    ],
    emptyTitle: "No F1 or motorsport sessions are listed right now",
    emptyText:
      "There are no racing sessions in the schedule feed at the moment. Check the Upcoming page or return before the next Grand Prix weekend.",
    searchTerms: ["f1", "formula 1", "grand prix", "nascar", "motogp", "indycar", "motorsport"]
  },
  {
    slug: "wnba",
    name: "WNBA",
    navLabel: "WNBA",
    shortLabel: "WNBA",
    h1: "StreamEast WNBA Live Streams & Schedule",
    title: "StreamEast WNBA – Live WNBA Streams & Schedule",
    description:
      "See the WNBA schedule on StreamEast with tip-off times in ET, live status and available stream sources for each listed women's basketball game.",
    sport: "Basketball",
    logo: "/logos/leagues/wnba.webp",
    logoAlt: "WNBA logo",
    featured: true,
    aliases: [],
    intro: [
      "StreamEast's WNBA page is the home for women's professional basketball on the site. Find live and upcoming games, check tip-off times in Eastern Time and open any matchup to see the stream sources available for it.",
      "The WNBA regular season typically runs from May through September, followed by the playoffs and the WNBA Finals. The league's schedule includes games across multiple time zones, so every listing is converted to ET for easy comparison."
    ],
    facts: [
      { label: "Regular season", value: "May – September" },
      { label: "Postseason", value: "WNBA Playoffs · WNBA Finals" },
      { label: "League", value: "Women's National Basketball Association" }
    ],
    faqs: [
      {
        q: "Is the WNBA on the same page as the NBA?",
        a: "No. StreamEast keeps the WNBA on this dedicated page so its schedule is not mixed in with NBA games."
      },
      {
        q: "When does the WNBA season start?",
        a: "The regular season normally begins in May and runs into September, with the playoffs and Finals following. The schedule board shows the exact games currently in the feed."
      },
      {
        q: "How do I open a WNBA stream?",
        a: "Choose a game from the list to open its match page. Available sources appear as server options once you start the player."
      }
    ],
    emptyTitle: "No WNBA games are listed right now",
    emptyText:
      "There are no WNBA matchups in the schedule feed at the moment. Check the Live or Upcoming pages, or return closer to the next tip-off.",
    searchTerms: ["wnba", "women's basketball", "wnba finals", "new york liberty", "las vegas aces"]
  },
  {
    slug: "ncaab",
    name: "College Basketball",
    navLabel: "NCAAB",
    shortLabel: "NCAAB",
    h1: "StreamEast College Basketball (NCAAB) Streams & Schedule",
    title: "StreamEast NCAAB – College Basketball Schedule & Streams",
    description:
      "Follow NCAAB on StreamEast with college basketball schedules, tip-off times in ET, live status and stream sources for men's NCAA games.",
    sport: "College Basketball",
    logo: "/logos/leagues/ncaab.webp",
    logoAlt: "NCAA college sports logo",
    featured: true,
    aliases: ["college-basketball"],
    intro: [
      "StreamEast's NCAAB page covers college basketball games that are currently part of the schedule feed. Browse men's NCAA matchups by status, see local team logos and open each game for its match page and available stream sources.",
      "The college basketball season usually begins in early November and runs through March, finishing with conference tournaments and March Madness. With so many teams and tip-off windows, the All, Live, Upcoming and Final filters help you find the games that matter today."
    ],
    facts: [
      { label: "Regular season", value: "November – early March" },
      { label: "Postseason", value: "Conference tournaments · March Madness" },
      { label: "Typical game days", value: "Most nights, especially midweek and weekends" }
    ],
    faqs: [
      {
        q: "What does NCAAB mean?",
        a: "NCAAB is shorthand for NCAA men's college basketball. StreamEast uses it as the page name so it is easy to tell apart from NCAAF (college football)."
      },
      {
        q: "Does this page include women's college basketball?",
        a: "This page is labelled for NCAAB and men's college basketball. Only games present in the schedule feed are displayed."
      },
      {
        q: "Can I filter college basketball games by status?",
        a: "Yes. Use the All, Live, Upcoming and Final filters above the schedule to see only the games in the state you want."
      }
    ],
    emptyTitle: "No college basketball games are listed right now",
    emptyText:
      "The feed has no NCAAB matchups at the moment. Check the Live and Upcoming schedule, or return when the next set of games is released.",
    searchTerms: ["ncaab", "college basketball", "march madness", "duke blue devils", "kansas jayhawks"]
  },
  {
    slug: "aew",
    name: "AEW",
    navLabel: "AEW",
    shortLabel: "AEW",
    h1: "StreamEast AEW Live Streams & Event Schedule",
    title: "StreamEast AEW – Live AEW Dynamite & Collision Schedule",
    description:
      "Follow AEW on StreamEast with listings for Dynamite, Collision and pay-per-view events, including ET start times, status and available stream sources.",
    sport: "Professional Wrestling",
    logo: "/logos/leagues/aew.webp",
    logoAlt: "All Elite Wrestling logo",
    featured: true,
    aliases: ["awe"],
    intro: [
      "StreamEast's AEW page lists All Elite Wrestling programmes and events that are currently present in the schedule feed. Shows such as AEW Dynamite and AEW Collision appear alongside pay-per-view events when they are carried.",
      "AEW runs shows throughout the year, with weekly television and periodic pay-per-view cards. Each listing shows the Eastern Time start, current status and a link to the event page, where you can choose from the available stream sources."
    ],
    facts: [
      { label: "Weekly shows", value: "Dynamite · Collision" },
      { label: "Special events", value: "Pay-per-view cards through the year" },
      { label: "Schedule", value: "Year-round" }
    ],
    faqs: [
      {
        q: "What does AEW stand for?",
        a: "AEW stands for All Elite Wrestling, the professional wrestling promotion whose shows are listed on this page."
      },
      {
        q: "Is AEW part of the WWE page?",
        a: "No. AEW and WWE are separate promotions with separate pages on StreamEast, so their schedules and events do not get mixed together."
      },
      {
        q: "Which AEW shows are listed?",
        a: "Any AEW programme currently returned by the feed is shown, which can include Dynamite, Collision and pay-per-view events."
      }
    ],
    emptyTitle: "No AEW events are listed right now",
    emptyText:
      "There are no AEW shows in the schedule feed at the moment. Check the Upcoming page or return closer to the next episode.",
    searchTerms: ["aew", "all elite wrestling", "aew dynamite", "aew collision", "wrestling"]
  },
  {
    slug: "golf",
    name: "Golf",
    navLabel: "Golf",
    shortLabel: "Golf",
    h1: "StreamEast Golf Live Streams & Tournament Schedule",
    title: "StreamEast Golf – Live Golf Streams & Tournament Schedule",
    description:
      "Follow golf tournaments on StreamEast, including major championship listings, round start times in ET and stream sources when coverage is carried.",
    sport: "Golf",
    logo: "/logos/leagues/golf.webp",
    logoAlt: "Golf flag and ball icon",
    featured: true,
    aliases: [],
    intro: [
      "StreamEast's golf page is the place for tournament listings when golf events are included in the schedule feed. Check which rounds are live or coming up, see start times in Eastern Time and open an event for its available stream sources.",
      "Golf's biggest weeks centre on the four men's majors: The Masters in April, the PGA Championship in May, the U.S. Open in June and The Open Championship in July. Regular tour events, team competitions and women's majors fill out the rest of the year."
    ],
    facts: [
      { label: "Major championships", value: "Masters · PGA Championship · U.S. Open · The Open" },
      { label: "Season", value: "Year-round across global tours" },
      { label: "Coverage note", value: "Listings depend on the schedule feed" }
    ],
    faqs: [
      {
        q: "Are golf majors shown on StreamEast?",
        a: "Major championships and other tournaments appear here whenever they are present in the schedule feed. If nothing is listed, no golf event is currently being carried."
      },
      {
        q: "Why can the golf schedule be empty during tournament weeks?",
        a: "The page only displays events supplied by the feed. Broadcast rights and feed coverage vary by tour and by round, so availability can change from week to week."
      },
      {
        q: "What time do golf rounds start?",
        a: "Start times depend on the tour, weather and tee sheet. Every StreamEast listing shows the event start time converted to Eastern Time (ET)."
      }
    ],
    emptyTitle: "No golf tournaments are listed right now",
    emptyText:
      "There are no golf events in the schedule feed at the moment. Check back during the next tour stop or major championship week.",
    searchTerms: ["golf", "pga tour", "the masters", "pga championship", "u.s. open golf", "the open championship"]
  },
  {
    slug: "tennis",
    name: "Tennis",
    navLabel: "Tennis",
    shortLabel: "Tennis",
    h1: "StreamEast Tennis Live Streams & Match Schedule",
    title: "StreamEast Tennis – Live Tennis Streams & Match Schedule",
    description:
      "Follow tennis on StreamEast with ATP, WTA and Grand Slam match listings, start times in ET, live status and stream sources when available.",
    sport: "Tennis",
    logo: "/logos/leagues/tennis.webp",
    logoAlt: "Tennis racket and ball icon",
    featured: true,
    aliases: [],
    intro: [
      "StreamEast's tennis page is for ATP, WTA, Grand Slam and other tennis matchups that are included in the schedule feed. See which matches are live or upcoming, view start times in Eastern Time and open a match for the available stream sources.",
      "The tennis calendar runs all year. The four Grand Slams anchor the season: the Australian Open in January, the French Open in late May and June, Wimbledon in late June and July, and the US Open in late August and September. Tour events continue around them across surfaces and time zones."
    ],
    facts: [
      { label: "Grand Slams", value: "Australian Open · French Open · Wimbledon · US Open" },
      { label: "Tours", value: "ATP · WTA · international team events" },
      { label: "Season", value: "Year-round" }
    ],
    faqs: [
      {
        q: "Which tennis tournaments can I find on StreamEast?",
        a: "Any tennis event or match currently returned by the schedule feed is listed here. That can include Grand Slam matches and tour-level events when coverage is available."
      },
      {
        q: "Are match times shown in local time?",
        a: "Listings use Eastern Time (ET). Because tennis is played across many time zones, converting everything to ET makes the daily order easier to follow."
      },
      {
        q: "Why is there no tennis schedule on some days?",
        a: "The page depends on the live schedule feed. If no tennis matches are present, the page will say so rather than showing outdated fixtures."
      }
    ],
    emptyTitle: "No tennis matches are listed right now",
    emptyText:
      "There are no tennis matchups in the schedule feed at the moment. Check the Live or Upcoming pages, or return during the next tournament.",
    searchTerms: ["tennis", "atp", "wta", "wimbledon", "us open tennis", "australian open", "french open"]
  },
  {
    slug: "other",
    name: "Other Sports",
    navLabel: "More Sports",
    shortLabel: "More Sports",
    h1: "StreamEast Other Sports Schedules & Live Streams",
    title: "Other Sports – Darts, Basketball & More | StreamEast",
    description:
      "Browse additional sports on StreamEast, including darts, NBL basketball, wrestling and other events that do not belong to a top-league page.",
    sport: "Multi-sport",
    logo: "/logos/leagues/other.webp",
    logoAlt: "StreamEast multi-sport icon",
    featured: true,
    aliases: [],
    intro: [
      "Not every event fits neatly into one of the major league pages. This StreamEast page collects the additional competitions currently in our schedule feed, such as PDC Darts, NBL Basketball, TNA Wrestling and other one-off events.",
      "Listings here work exactly like the rest of the site: check the start time in Eastern Time, see whether the event is live and open its match page for available stream sources and backup servers."
    ],
    facts: [
      { label: "Examples", value: "PDC Darts · NBL Basketball · TNA Wrestling" },
      { label: "Updates", value: "Follows the same live schedule feed" },
      { label: "Dedicated pages", value: "Top leagues have their own sections" }
    ],
    faqs: [
      {
        q: "Why is an event listed under Other Sports?",
        a: "Events are grouped here when their competition does not belong to one of StreamEast's dedicated pages, such as NFL, NBA, Soccer or UFC & MMA."
      },
      {
        q: "Can I still watch events from this page?",
        a: "Yes. Select any event to open its match page, where the available stream sources are listed just like on the top-league pages."
      },
      {
        q: "Will more sports get their own pages?",
        a: "The top-league pages are fixed for now. Other competitions may get dedicated pages in the future if there is enough demand and regular coverage."
      }
    ],
    emptyTitle: "No additional sports are listed right now",
    emptyText:
      "There are no events in the Other Sports feed at the moment. Browse the main leagues or check the full schedule for live and upcoming action.",
    searchTerms: ["darts", "pdc darts", "nbl", "tna wrestling", "other sports"]
  }
];

export const LEAGUE_BY_SLUG: Record<string, League> = Object.fromEntries(
  LEAGUES.map((league) => [league.slug, league])
);

export const FEATURED_LEAGUES: League[] = LEAGUES.filter((league) => league.featured);

/** Quick navigation labels and targets shown in the homepage hero. */
export const QUICK_NAV: { label: string; href: string }[] = [
  { label: "NFL", href: "/league/nfl/" },
  { label: "NBA", href: "/league/nba/" },
  { label: "NHL", href: "/league/nhl/" },
  { label: "MLB", href: "/league/mlb/" },
  { label: "UFC / MMA", href: "/league/ufc-mma/" },
  { label: "Soccer", href: "/league/soccer/" },
  { label: "CFB", href: "/league/cfb/" },
  { label: "F1", href: "/league/f1/" }
];

/** Alternate slugs that have a real page and should redirect to a canonical league URL. */
export const LEAGUE_ALIASES: { alias: string; target: LeagueSlug }[] = LEAGUES.flatMap((league) =>
  league.aliases.map((alias) => ({ alias, target: league.slug }))
);

export function getLeague(slug: string | undefined | null): League {
  return (slug && LEAGUE_BY_SLUG[slug]) || LEAGUE_BY_SLUG.other;
}
