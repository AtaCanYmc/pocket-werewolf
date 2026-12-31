<div align="center">

![Pocket Werewolf: a pale wolf in front of a red sun](./docs/images/banner.webp)

**Werewolf (Mafia) for a group of friends, played on everyone's phone.**

[**Play now**](https://pocketwerewolf.com.tr/) &nbsp;|&nbsp; [Roles](./docs/ROLES.md) &nbsp;|&nbsp; [Host your own](./docs/DEPLOYMENT.md) &nbsp;|&nbsp; [Roadmap](./ROADMAP.md) &nbsp;|&nbsp; [Trailer](https://www.youtube.com/watch?v=aGhv4UHsP_c) &nbsp;|&nbsp; [Instagram](https://www.instagram.com/pocketwerewolfs/) &nbsp;|&nbsp; [TikTok](https://www.tiktok.com/@pocketwerewolf)

[![CI/CD](https://github.com/AtaCanYmc/pocket-werewolf/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/AtaCanYmc/pocket-werewolf/actions/workflows/ci-cd.yml)
[![Version](https://img.shields.io/github/package-json/v/AtaCanYmc/pocket-werewolf?label=version)](https://github.com/AtaCanYmc/pocket-werewolf/releases)
[![npm](https://img.shields.io/npm/v/%40pocket-werewolf%2Fcli?label=npm)](https://www.npmjs.com/org/pocket-werewolf)
[![License: GPL-3.0](https://img.shields.io/github/license/AtaCanYmc/pocket-werewolf)](./LICENSE)

</div>

**You do not need to set anything up.** Open [the game](https://pocketwerewolf.com.tr/) and play: it is free, and nobody needs an account, an installation or a server. Everything below about servers is for people who want to run or change the game themselves.

One person opens a room, everyone else joins with a four-letter code or a QR code. The game deals secret roles, collects the night actions, works out who died, and counts the votes. Nobody has to sit out as moderator.

It runs in the browser and can be installed to a phone's home screen. There is no game server to operate: the app is a static site, and [Supabase](https://supabase.com) stores the rooms and syncs the players.

![The same game on a TV, a laptop, two phones and a tablet](./docs/images/devices.webp)

## A game in eight pages

| Open the game | Gather in the lobby | Learn your role | Act at night |
| :---: | :---: | :---: | :---: |
| ![Start page with a wolf in front of a red sun](./docs/images/menu.webp) | ![Lobby with eight players, one of them a bot](./docs/images/lobby.webp) | ![The page of the Seer, with a red eye](./docs/images/role.webp) | ![The Seer has chosen whose side to learn](./docs/images/night.webp) |

| Hear who died | Discuss | Vote | See who was who |
| :---: | :---: | :---: | :---: |
| ![Friederike, a Villager, was killed in the night](./docs/images/dawn.webp) | ![The living and the dead by day, with marks for suspects](./docs/images/day.webp) | ![Three votes against one suspect](./docs/images/vote.webp) | ![The village wins, and every role is open](./docs/images/end.webp) |

## On every screen

| Device | How to use it |
| :--- | :--- |
| **iPhone and iPad** | Open the game in Safari. To install it: **Share**, then **Add to Home Screen** |
| **Android** | Open the game in Chrome. To install it: **Install** on the start page |
| **Computer** | Any current browser. The start page has a layout of its own for wide screens |
| **TV** | Open the address with `/?tv` in the TV's browser and scan the code with the host's phone ([step by step](https://about.pocketwerewolf.com.tr/en/tv/)) |
| **One phone for several people** | Add them in the lobby and pass the phone around. A page in between hides each role |

**On a TV**, everyone sees the phase, the clock and the votes, and never a secret:

![The village votes, on a TV: eight players with their votes](./docs/images/tv.webp)

| On a computer | On a tablet |
| :---: | :---: |
| ![Start page on a wide screen, with the picture on the left](./docs/images/desktop.webp) | ![The end of a game on a tablet](./docs/images/tablet.webp) |

## What is in the game

- **Twenty-one roles.** The village has the Villager, Seer, Doctor, Bodyguard, Jailer, Witch, Hunter, Mayor, Medium and Cupid. The pack has the Werewolf, Alpha Wolf, Shadow Wolf, White Wolf, Dream Wolf, Sorceress, Blind Minion and Knowing Minion. The White Wolf hunts with them but wins only alone. Three belong to no side: the Jester wins if the village executes them, the Survivor by living to the end, and the Serial Killer by killing almost everyone. [What each one does](./docs/ROLES.md).
- **Ready-made or custom decks.** The deck follows the number of players by itself until the host chooses one. Presets for 4, 6, 8 and 10 players, six ready-made evenings with a story and rules of their own, or build your own deck and save it for the next room. A link shares a deck together with its rules. The lobby says whether a deck favors one side, judged from simulated bot games, and can deal a balanced surprise deck. A game needs at least three players, bots included.
- **Village events.** An option for groups that know the game: every day a new rule changes the vote. Sometimes only a majority can execute, sometimes passes do not count, sometimes a tie is broken by lot. Night events do the same for the nights: a holy night without attacks, a blood moon without healing, or snow that shows how many wolves are left.
- **Practice game.** New to Werewolf? One tap deals you into a game with five bots, without time limits, and tips explain each step.
- **Riddle of the day.** A short daily logic puzzle on the start page: read who voted for whom, spot the one lie, and find the wolf.
- **Bots for empty seats.** Too few people? The host fills the lobby with bots, so even one person can play. They act at night, vote and say whom they suspect, and they know no more than a person in their seat would. Easy bots mostly guess; normal ones learn from who voted against whom, and hard ones also listen to what other bots say. In the chat you can tap quick phrases such as "I suspect Bora", which everyone reads in their own language and the bots act on. With a wolf-heavy deck the pack still wins more often.
- **Games survive a dropout.** Everyone sees who lost their connection, and the host can put a bot in that seat. The bot keeps the name and the role. Leaving a running game does the same.
- **One Night mode.** One night, one vote, done in 5 to 10 minutes. The village wins if it catches a single evil player.
- **Watch and join later.** Friends who come after the game has begun can watch it, without seeing any secrets, and take a seat in the next one.
- **An AI at the table.** Developers can seat a language model, such as Claude or one that runs on their own computer, in a room whose host allows it. Everyone sees that the seat belongs to an AI, and it knows no more than a person there would. The company behind the model sees the names and the chat. The [MCP server](./packages/mcp/README.md) and the [command line](./packages/cli/README.md) show how.
- **Private rooms.** Set a room password, and only friends who know it can join. Anyone the host removes from the lobby stays out until the host lets them back in.
- **House rules.** Choose whether deaths reveal roles, whether the Doctor can protect themselves, and whether votes are anonymous. If they are not, the village can look up who voted for whom in earlier rounds. Groups can also play a quiet first night, a second vote after a tie, a trial with a defence and a verdict, a last word for the condemned, a turn to speak for everyone, and three extra cards in the middle for One Night.
- **Rematch and match summary.** After a game, see what everyone did each night and who voted for whom, then deal the same deck again with one tap.
- **Awards.** After a game, titles such as *Sharp eye* or *Perfect mask* go to the players who stood out.
- **Replay.** Go through a finished game step by step, with every role and every secret move in view.
- **A result card to share.** The winner, all roles and the best moment of the game as one picture, ready for your group chat.
- **Your record.** Games, wins and ten badges to earn, kept on your device. A short code takes them to a new phone, without an account.
- **Private notes.** Mark whom you suspect and whom you trust, and keep a notebook during the game. The marks are there when you vote, and nobody else sees them.
- **Accessible controls.** Buttons have names and say what is selected, and dialogs work with a keyboard and a screen reader.
- **Private chats.** The wolves plan at night in their own channel, and eliminated players talk in ghost chat.
- **Something to do for the dead.** Eliminated players guess each night whom the wolves will take, and name their suspects by day. Nobody alive learns the guesses, and the last page shows the best ghost.
- **Four languages.** English, Turkish, French and German.
- **A TV as the village square.** Open the game on a TV, laptop or tablet with `/?tv` at the end of the address, and scan the code there with the host's phone ([step by step](https://about.pocketwerewolf.com.tr/en/tv/)). It takes no seat. The lobby shows a QR code to join, and the game shows the phase, the clock, the living and the dead, and the votes. It never shows a secret.
- **A score for the evening.** From the second game in a room on, the lobby and the end page show how often each person has won. Bots are not counted.
- **One phone for several people.** Someone without a phone? Add them in the lobby and pass your phone around. A page between two people keeps everyone's role to themselves.
- **A narrator for the living room.** Playing face to face? Turn the narrator on for one phone, and it reads out nightfall, deaths, votes and the winner in the language of that phone. English, German and French have a recorded storyteller, and the phone's own voice reads the names and Turkish. It never says a secret.
- **Sounds of a real workshop.** Recordings of wood, paper, iron, bells and one wolf, all in the public domain and under 150 KB together. When one has not loaded, the browser draws a simpler version itself.

The [website](https://about.pocketwerewolf.com.tr/en/) has a page for each role, and [cards to print](https://about.pocketwerewolf.com.tr/en/cards/) for an evening without phones. With a 3D printer, you can make the roles as [plaques](https://www.printables.com/model/1981166-werewolf-role-plaques-21-woodcut-tiles) instead.

## How a match flows

![Game phases: lobby, role reveal, night, dawn, day and voting, repeating until someone wins, with a Hunter interrupt](./docs/diagrams/game-phase-state-machine.svg)

The village wins when no evil player is left alive. The pack wins when living evil players equal or outnumber the rest. Neither can win while a Serial Killer or a White Wolf lives, who each win alone as one of the last two. The Jester wins alone if the vote executes them, and the game ends there. A Survivor who is still alive shares the win of either side. In One Night mode the first vote decides the game. The night, the day and the vote have a time limit that the host picks in the lobby. When it runs out the game moves on by itself, and whoever has not acted is skipped. The host can also move on early, pause, or play without limits.

## Run it locally

This is for changing the game, not for playing it. You need Node.js `^20.19.0` or `>=22.12.0`.

```bash
git clone https://github.com/AtaCanYmc/pocket-werewolf.git
cd pocket-werewolf
npm install
npm run dev:local
```

The game opens at <http://localhost:5174> with its real rules and bots. It needs no Docker, account or keys. Rooms are gone when you stop the command.

Or run the published [npm packages](https://www.npmjs.com/org/pocket-werewolf) without cloning the repository:

```bash
# Start a local game server (ephemeral PGlite + web UI at http://127.0.0.1:5174)
npx @pocket-werewolf/cli serve

# Register the local stdio MCP server in Claude Code
claude mcp add pocket-werewolf -- npx -y @pocket-werewolf/mcp --name Claude

# Print MCP config for Cursor or Claude Desktop
npx @pocket-werewolf/cli mcp config --client cursor

# Install the typed Node.js SDK
npm install @pocket-werewolf/sdk
```

Without installing anything, this button opens the project in your browser and starts the game there:

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/AtaCanYmc/pocket-werewolf)

To use a [Supabase](https://supabase.com/dashboard) project of your own instead, run `npm run setup:server`. It creates the project, installs the database, writes `.env` and prints a link that sets up everyone's phone.

This button does the same in your browser, without installing anything. It opens a terminal that asks the questions. The [guide with pictures](https://about.pocketwerewolf.com.tr/en/setup/) shows each step:

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/AtaCanYmc/pocket-werewolf?devcontainer_path=.devcontainer%2Fsetup%2Fdevcontainer.json)

By hand, run `cp .env.example .env`, then:

1. In your Supabase project, turn on **anonymous sign-ins** in the Authentication settings. Then run [`supabase/schema.sql`](./supabase/schema.sql) in the SQL Editor.
2. Put your project's URL and publishable key in `.env`:

   | Variable | Value |
   | :--- | :--- |
   | `VITE_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | The project's publishable key, or the older `anon` key |

3. Start the app with `npm run dev` and open <http://localhost:5173>.

You can skip `.env` and enter the same two values in the app's Settings instead. To run Supabase on your own machine with Docker, use `make setup`; the [development guide](./docs/DEVELOPMENT.md) covers it, along with the published [developer packages](./docs/DEVELOPMENT.md#developer-packages-sdk-cli-mcp-and-arena) on [npm](https://www.npmjs.com/org/pocket-werewolf) (`npx @pocket-werewolf/cli serve`, `npx -y @pocket-werewolf/mcp`, `@pocket-werewolf/sdk`, and AI Arena) and [ecosystem roadmap](./docs/developers/DX_ROADMAP.md).

## Host your own copy

The link from `npm run setup:server` already lets your friends play on your server in the hosted game. You only need a copy of the app if you want your own address or your own changes:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAtaCanYmc%2Fpocket-werewolf&project-name=pocket-werewolf&repository-name=pocket-werewolf&env=VITE_SUPABASE_URL,VITE_SUPABASE_ANON_KEY&envDescription=The%20address%20and%20the%20publishable%20key%20of%20your%20Supabase%20project.%20%22npm%20run%20setup%3Aserver%22%20writes%20both%20to%20.env.&envLink=https%3A%2F%2Fgithub.com%2FAtaCanYmc%2Fpocket-werewolf%2Fblob%2Fmain%2Fdocs%2FDEPLOYMENT.md%231-set-up-supabase) [![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/AtaCanYmc/pocket-werewolf)

Each button copies the repository to your account and asks for the two values above. The [deployment guide](./docs/DEPLOYMENT.md#2-choose-a-host) covers these and other hosts.

## How it works

![Browsers send moves to Postgres; Realtime tells every browser when something changed](./docs/diagrams/system-architecture.svg)

Every browser sends its moves to Postgres, which checks them, deals the roles, and resolves nights and votes. Each browser gets back only what its player may know. The host decides when to move on. If the host drops out, another connected player takes over after about half a minute. Clients also refresh by themselves, every ten seconds while live updates arrive and every three seconds otherwise, so a missed update corrects itself. A player who reloads the page or loses the connection returns to the same game.

A move reaches the other players in about half a second: median 0.55 s and 90% within 0.75 s, measured in December 2026 from a home connection against the hosted game. [`scripts/measure-latency.mjs`](./scripts/measure-latency.mjs) measures your own project.

Built with React, TypeScript, Vite, Tailwind CSS and Supabase. [ARCHITECTURE.md](./ARCHITECTURE.md) has the details.

> [!NOTE]
> Secret roles never leave the database for players who should not see them. Whoever runs the Supabase project can read everything, though, so pick that person well. [SECURITY.md](./SECURITY.md#known-limits) lists the known limits.

## Questions

<details>
<summary><b>Does it work offline?</b></summary>
<br>

The app itself opens offline after the first visit, including the role guide. Playing needs a connection, because the players sync through Supabase.
</details>

<details>
<summary><b>What happens to old rooms?</b></summary>
<br>

Whenever someone creates or joins a room, the app deletes lobbies older than 6 hours, and any room or log older than 24 hours. The same cleanup also runs every night at 02:00 UTC, and deletes anonymous users who have not been seen for 90 days.
</details>

<details>
<summary><b>Can I stop strangers from creating rooms in my copy?</b></summary>
<br>

Set an admin password in the `app_settings` table of your Supabase project. The app then asks for it before creating a room, and the database rejects a room without it.
</details>

## Documentation

| Read this | To |
| :--- | :--- |
| [Roles](./docs/ROLES.md) | Look up every role and what it can do |
| [Deployment](./docs/DEPLOYMENT.md) | Host your own copy on GitHub Pages, Cloudflare, Vercel or any static host |
| [Supabase costs](./docs/SUPABASE_PRICING.md) | See what the free and the paid plan hold, and when to change |
| [Emergency guide](./docs/EMERGENCY.md) | Move the game to a server of your own if Supabase fails |
| [Alternatives to Supabase](./docs/SUPABASE_ALTERNATIVES.md) | Compare where else the game could run, and what was tried |
| [Development](./docs/DEVELOPMENT.md) | Set up the project, run checks, use local Supabase |
| [Developer packages](./docs/DEVELOPMENT.md#developer-packages-sdk-cli-mcp-and-arena) | Start a local game with one command, connect an AI, or write a player in Node.js |
| [Architecture](./ARCHITECTURE.md) | Understand the state flow and the database |
| [Contributing](./CONTRIBUTING.md) | Send a change, add a role or a language |
| [Security](./SECURITY.md) | Report a vulnerability and read the known limits |
| [Changelog](./CHANGELOG.md) | See what changed in each release |

## License

[GPL-3.0](./LICENSE). Contributions are welcome under the same license.
