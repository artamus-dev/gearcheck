# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

TypeScript throughout. React frontend, NestJS backend, SQLite file for data. Packing lists come from a language model on Vultr Serverless Inference (the same OpenAI-compatible setup as notifly-server), with a rules-based list when the model is unavailable.

## Users

One person: a hobby photographer and videographer who owns two camera systems (Canon EF-M/EF and Sony E), action and 360 cameras, a drone, and several dozen small accessories. They use it at a desk to look over and maintain the inventory, and on a phone beside the storage cabinet while packing.

## Product Purpose

See every piece of equipment, what it cost and where it is stored, and turn an upcoming trip or shoot into a packing list drawn only from gear already owned. Success is leaving home with a kit that works together and suits the place, activity and weather, without searching for where things are.

## Positioning

It knows which of your own pieces work together (mounts, batteries, cases) and where each one lives, so a packing list is a route through your storage and not a generic checklist.

## Operating Context

- Desktop and phone on the same home network. No accounts or login.
- Packing happens standing up, phone in one hand, shortly before leaving.
- Inventory began as a spreadsheet; CSV import must stay supported in the existing column format.

## Capabilities and Constraints

- Inventory: name, brand, category, price paid, purchase date, serial number, condition, notes, storage location.
- CSV columns: `name,brand,category,purchase_price,purchase_date,serial_number,condition,notes`. The file carries no storage location, so imported gear starts without one until the user assigns it.
- Categories in use: camera, lens, accessory, storage, lighting, audio, other. "Storage" as a category means memory cards; where gear is kept is called its "place".
- Conditions in use: new, like-new, fair.
- Currency is the Philippine peso; some prices have centavos.
- Brand names arrive with mixed capitals (canon and Canon, sigma and Sigma) and must count as one brand.
- Weight and water protection per item, each of which may be unknown. An item with both is verified.
- The owner's AI agent can plan a trip over MCP, within a weight limit. The agent chooses; gearcheck gives facts, adds up and warns.
- Trip wizard asks about the place and activity (zoo, swimming and so on). Weather awareness means general assumptions, not a live forecast.
- The interface must be able to hide money amounts.
- The model may suggest only gear in the inventory.

## Brand Commitments

Repository name: gearcheck. The earlier prototype ("Gear Tracker") is a high-level functional reference only: total spend, item count, spend by category, spend by brand, hide values, CSV import, add gear, light and dark themes.

## Evidence on Hand

- The owner's real gear list, several dozen items. Private: it stays in the local database, and no items, counts or amounts from it belong in the repository.
- One screenshot of the lost prototype.
- No product photographs of the gear.

## Product Principles

1. Never recommend something the owner does not have.
2. Every suggested item says why it is coming and where to fetch it.
3. A list still arrives when the model does not.
4. A partial kit is a failure: a body without its battery, card or matching lens is flagged.
5. Unknown stays unknown: a missing place or serial number is shown as missing, never guessed.
