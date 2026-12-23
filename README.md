<div align="center">

![Pocket Werewolf: a werewolf under a full moon](./docs/images/banner.webp)

**Werewolf (Mafia) for a group of friends, played on everyone's phone.**

[**Play now**](https://atacanymc.com.tr/pocket-werewolf/) &nbsp;|&nbsp; [Watch the trailer](https://youtu.be/p_DoCfhigFc) &nbsp;|&nbsp; [Roles](./docs/ROLES.md) &nbsp;|&nbsp; [Host your own](./docs/DEPLOYMENT.md) &nbsp;|&nbsp; [Roadmap](./ROADMAP.md)

[![CI/CD](https://github.com/AtaCanYmc/pocket-werewolf/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/AtaCanYmc/pocket-werewolf/actions/workflows/ci-cd.yml)
[![Version](https://img.shields.io/github/package-json/v/AtaCanYmc/pocket-werewolf?label=version)](https://github.com/AtaCanYmc/pocket-werewolf/releases)
[![License: GPL-3.0](https://img.shields.io/github/license/AtaCanYmc/pocket-werewolf)](./LICENSE)

</div>

One person opens a room, everyone else joins with a four-letter code or a QR code. The game deals secret roles, collects the night actions, works out who died, and counts the votes. Nobody has to sit out as moderator.

It runs in the browser, needs no account, and can be installed to a phone's home screen. There is no game server to operate: the app is a static site, and [Supabase](https://supabase.com) stores the rooms and syncs the players.

| Gather in the lobby | Learn your role | Act at night | Vote by day |
| :---: | :---: | :---: | :---: |
| ![Lobby with six players ready](./docs/images/lobby.webp) | ![Role card showing the Seer](./docs/images/role.webp) | ![Werewolf choosing a target](./docs/images/night.webp) | ![Players voting on a suspect](./docs/images/vote.webp) |

## What is in the game

- **Ten roles on two sides.** The village has the Villager, Seer, Doctor, Witch and Hunter. The pack has the Werewolf, Dream Wolf, Sorceress, Blind Minion and Knowing Minion. [What each one does](./docs/ROLES.md).
- **Ready-made or custom decks.** Presets for 4, 6, 8 and 10 players, or build your own. A game needs at least three players.
- **House rules.** Choose whether deaths reveal roles, whether the Doctor can protect themselves, and whether votes are anonymous.
- **Private chats.** The wolves plan at night in their own channel, and eliminated players talk in ghost chat.
- **Four languages.** English, Turkish, French and German.
- **Sound without downloads.** Howls, bells and gongs are synthesized in the browser with the Web Audio API.

## How a match flows

```mermaid
stateDiagram-v2
    [*] --> lobby
    lobby --> role_reveal: host starts
    role_reveal --> night
    night --> dawn: actions resolved
    dawn --> day
    day --> voting
    voting --> night: next round
    night --> hunter_shot: Hunter dies
    voting --> hunter_shot: Hunter voted out
    hunter_shot --> dawn: after a night death
    hunter_shot --> night: after a vote
    night --> ended: a side wins
    voting --> ended: a side wins
    hunter_shot --> ended: a side wins
    ended --> lobby: play again
```

The village wins when no evil player is left alive. The pack wins when living evil players equal or outnumber the rest. The host moves the game between phases; the countdown during the day is a guide and does not advance the phase by itself.

## Run it locally

You need Node.js `^20.19.0` or `>=22.12.0`, and a free [Supabase](https://supabase.com/dashboard) project.

```bash
git clone https://github.com/AtaCanYmc/pocket-werewolf.git
cd pocket-werewolf
npm install
cp .env.example .env
```

1. In the Supabase SQL Editor, run [`supabase/schema.sql`](./supabase/schema.sql).
2. Put your project's URL and anon key in `.env`:

   | Variable | Value |
   | :--- | :--- |
   | `VITE_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | The project's public anon key |

3. Start the app with `npm run dev` and open <http://localhost:5173>.

You can skip `.env` and enter the same two values in the app's Settings instead. To run Supabase on your own machine with Docker, use `make setup`; the [development guide](./docs/DEVELOPMENT.md) covers it.

## How it works

```mermaid
flowchart LR
    Host["Host's browser<br/>runs the game rules"]
    Players["Players' browsers"]
    subgraph Supabase
        DB[("Postgres<br/>rooms, players, actions,<br/>votes, logs")]
        RT["Realtime"]
    end
    Host -- "phase changes, results" --> DB
    Players -- "actions, votes, chat" --> DB
    DB -- "row changes" --> RT
    RT -- "live updates" --> Host
    RT -- "live updates" --> Players
```

Every browser writes to Postgres and listens for row changes. The host's browser resolves nights and votes. If the host drops out for 12 seconds, another connected player takes over. Clients also refresh every three seconds, so a missed update corrects itself.

Built with React, TypeScript, Vite, Tailwind CSS and Supabase. [ARCHITECTURE.md](./ARCHITECTURE.md) has the details.

> [!IMPORTANT]
> **Play with people you trust.** There is no login, and the database accepts reads and writes from anyone who has the anon key. A technically minded player could look up secret roles or change a game. Closing this gap is the next milestone on the [roadmap](./ROADMAP.md).

## Questions

<details>
<summary><b>Does it work offline?</b></summary>
<br>

The app itself opens offline after the first visit, including the role guide. Playing needs a connection, because the players sync through Supabase.
</details>

<details>
<summary><b>What happens to old rooms?</b></summary>
<br>

Whenever someone creates or joins a room, the app deletes lobbies older than 6 hours, and any room or log older than 24 hours. If your Supabase project has the `pg_cron` extension on when you run the schema, the same cleanup also runs every night at 02:00.
</details>

<details>
<summary><b>Can I stop strangers from creating rooms in my copy?</b></summary>
<br>

Set an admin password in the `app_settings` table of your Supabase project. The app then asks for it before creating a room. This is a check in the app, not a database rule, so it deters casual visitors only.
</details>

## Documentation

| Read this | To |
| :--- | :--- |
| [Roles](./docs/ROLES.md) | Look up every role and what it can do |
| [Deployment](./docs/DEPLOYMENT.md) | Host your own copy on GitHub Pages, Vercel or any static host |
| [Development](./docs/DEVELOPMENT.md) | Set up the project, run checks, use local Supabase |
| [Architecture](./ARCHITECTURE.md) | Understand the state flow and the database |
| [Contributing](./CONTRIBUTING.md) | Send a change, add a role or a language |
| [Security](./SECURITY.md) | Report a vulnerability and read the known limits |
| [Changelog](./CHANGELOG.md) | See what changed in each release |

## License

[GPL-3.0](./LICENSE). Contributions are welcome under the same license.
