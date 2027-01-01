# Contributing

Bug reports, ideas and pull requests are welcome. For anything larger than a fix, open an issue first, so we agree on it
before you spend time.

## Set up

You need Node 24 or newer.

```sh
npm ci
npm run dev:server   # in one terminal
npm run dev:web      # in another, then open the address Vite prints
```

To try things without touching your own gear, start the server with `GEARCHECK_DB=:memory:`.

## Before you open a pull request

- Run `npm run typecheck`, `npm test` and `npm run build`. GitHub runs them too.
- Add a test when you change a rule or a calculation.
- Use the words in [GLOSSARY.md](GLOSSARY.md), in code and on screen. [DESIGN.md](DESIGN.md) describes how the app looks.
- If you changed how the app looks, add screenshots.
- Use made-up gear in tests, screenshots and issues. Never post your own serial numbers, prices or places.
- Ask before you add a dependency. The README explains [how dependencies are updated](README.md#update-dependencies).

## License

gearcheck is licensed under [AGPL-3.0](LICENSE), and so is what you contribute. You keep the copyright on your work.

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).
