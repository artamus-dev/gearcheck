# Security

Report a security problem through a
[private report](https://github.com/artamus-dev/gearcheck/security/advisories/new), not in a public issue. Say what an
attacker could do and how to reproduce it. Fixes go into the newest version only.

## What to expect from gearcheck

gearcheck is made for one person on a home network. It has no login: anyone who can reach its port can read and change
everything in it. Do not put it on the internet without a login in front of it. That it has no login is known, so it
needs no report.

These are worth a report, for example:

- a web page you visit that can read or change your gear
- an AI agent that reaches prices, serial numbers or places through the MCP server
- text in an imported file that runs as code
