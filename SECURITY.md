# Security Policy

## Supported Versions

The following versions of Pocket Werewolf receive security updates:

| Major Version | Supported | Notes |
| :--- | :--- | :--- |
| `2.x` | Yes | Active production branch |
| `1.x` | No | Legacy architecture |

## Known Limits

These are known and planned for [v2.9.0](./ROADMAP.md), so they do not need a report:

- There is no login. A player is identified by a random ID kept in their browser.
- Row Level Security is on, but the policies on the game tables allow public access. Anyone with the anon key can read secret roles and change rooms, players, actions and votes.
- Phase control and the room creation password are enforced by the app, not by the database.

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
