# Up North

Up North is a quiet Wisconsin-winter game about Timber, a brass-jointed wolf who reads the land. It is a new repository,
built from the owner's earlier game by lifting the parts that held up. The first act, "First Light", opens in Wausau.

Status: M3a, the world renders. Play opens the valley to look around; nothing else is playable yet.

## Run

Node 24 is required. On the maintainer's machine an older Node on PATH shadows nvm, so put the nvm Node first on PATH
and check that `node -v` prints v24.

```sh
nvm use
npm ci
npm start
npm test
npm run test:e2e
npm run check
```

## Design record

- [docs/build-plan.md](docs/build-plan.md): the milestone plan and its numbered decisions (sanitised public copy).
- [docs/design-review.md](docs/design-review.md): the review of the earlier game that led to this one (sanitised public copy).

## Controls

<!-- controls:start -->
<!-- controls:end -->

## AI disclosure

No generated image is carried yet; if one is, it is listed with its prompt in [docs/provenance.md](docs/provenance.md).
The wolf model and all code are original work.

## License

MIT for the code and the original assets (see [LICENSE](LICENSE)). Third-party fonts, libraries and textures keep their own
licences, listed in [THIRD_PARTY.md](THIRD_PARTY.md).
