# Security Policy

## Supported Versions

The following versions of Pocket Werewolf receive security updates:

| Major Version | Supported | Notes |
| :--- | :--- | :--- |
| `2.x` | Yes | Active production branch |
| `1.x` | No | Legacy architecture |

## Known Limits

These are known and planned for [v2.9.0](./ROADMAP.md), so they do not need a report:

- There is no login. Each browser signs in anonymously, and a player who clears their browser data loses their place in the game.
- Row Level Security is on, but the policies on the game tables allow public access. Anyone with the anon key can read secret roles, change or delete existing rooms and players, and write actions and votes. New rooms and players can only be added through the `create_room` and `join_room` database functions.
- Phase control is enforced by the app, not by the database.

Host the game for people you trust, and do not store anything sensitive in the same Supabase project.

## Reporting a Vulnerability

Security issues must be reported privately to prevent premature disclosure.

### Reporting Procedure

1. Do not open public GitHub issues or pull requests for security vulnerabilities.
2. Email reports directly to: [atacanymc@gmail.com](mailto:atacanymc@gmail.com) with the subject line `[SECURITY] Pocket Werewolf Vulnerability Report`.
3. Include the following details in your report:
   - Vulnerability category (for example, Supabase Row Level Security policy bypass, cross-site scripting, denial of service).
   - Step-by-step reproduction instructions or a minimal proof-of-concept payload.
   - Affected client components, database functions, or API routes.
   - Assessment of potential impact on game rooms or player sessions.

### Response Timeline

- Initial acknowledgment: Within 48 hours of receipt.
- Validation and triage status: Within 5 business days.
- Remediation and disclosure coordination: Patch deployed to main prior to public release notes.
