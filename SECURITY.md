# Security Policy

## Supported Versions

The following versions of Pocket Werewolf receive security updates:

| Major Version | Supported | Notes |
| :--- | :--- | :--- |
| `2.x` | Yes | Active production branch |
| `1.x` | No | Legacy architecture |

## Known Limits

These are known, so they do not need a report:

- There is no login. Each browser signs in anonymously, and a player who clears their browser data loses their place in the game.
- When a Hunter dies, the room's data names them so they can take their last shot. In a room that hides roles at death, a technically minded player could look that up.
- A room password keeps out strangers who guess the code. Each anonymous user gets five tries in 10 minutes, but someone who keeps signing in as a new user gets more, limited by what Supabase applies per IP address. Use a password that is hard to guess, and not one you use elsewhere.
- A player whom the host removed from the lobby is blocked by their anonymous user. Someone who clears their browser data becomes a new user and can join again. Set a new room password to keep them out.
- People who share a phone rely on each other: the page between them hides a role from a glance, but whoever holds the phone can say they are someone else on it.
- Anyone with the room code, and the password if there is one, can watch a running game, or the lobby as a TV screen. Spectators get only what the whole village knows, but they can read the village chat. The room sees who is watching, and the host can remove them.
- A code that takes a record to another device works for 15 minutes, for anyone who has it. The record holds only counts of games, roles and badges, and the IDs of the last games, without a name. Each anonymous user gets ten tries in 10 minutes at about a trillion codes.
- Other rate limits count per anonymous user and only requests that succeed. Each anonymous user gets five wrong admin passwords in 10 minutes. Someone who keeps signing in as a new user gets more, so use a long one.
- An AI player joins only if the host allows it, and is marked for everyone. The mark depends on honesty: a program that does not say it is an AI looks like any other phone.
- Each anonymous user gets 20 wrong room codes in 10 minutes, and a room holds 40 players who join and 40 who watch. Someone who keeps signing in as a new user gets more, as with the room password.
- A link can offer another Supabase project to play on. The app names it and asks before it connects, because whoever runs that project can read what is written there.

When the app fails, it sends the error message, the line of code, the app version, the phase of the game and the kind of browser to the Supabase project it plays on. The report holds no name, user, room or chat, and is deleted 30 days after the error was last seen. The hosted game also tells PostHog the same facts without the error message.

Secret roles, night actions, anonymous votes and private chat reach only the players who may see them. Whoever runs the Supabase project can still read everything. Do not store anything sensitive in the same Supabase project.

## Reporting a Vulnerability

Security issues must be reported privately to prevent premature disclosure.

### Reporting Procedure

1. Do not open public GitHub issues or pull requests for security vulnerabilities.
2. Email reports directly to: [security@pocketwerewolf.com.tr](mailto:security@pocketwerewolf.com.tr) with the subject line `[SECURITY] Pocket Werewolf Vulnerability Report`.
3. Include the following details in your report:
   - Vulnerability category (for example, Supabase Row Level Security policy bypass, cross-site scripting, denial of service).
   - Step-by-step reproduction instructions or a minimal proof-of-concept payload.
   - Affected client components, database functions, or API routes.
   - Assessment of potential impact on game rooms or player sessions.

### Response Timeline

- Initial acknowledgment: Within 48 hours of receipt.
- Validation and triage status: Within 5 business days.
- Remediation and disclosure coordination: Patch deployed to main prior to public release notes.
