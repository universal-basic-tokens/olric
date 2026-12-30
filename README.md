# Olric

[Explore the atlas](https://olric.app) · [Methodology](atlas/README.md) · [Manifesto in four languages](atlas/MANIFESTO.md) · [Contribute](atlas/CONTRIBUTING.md)

How many hours of work would pay for an AI subscription in your country? Olric lets you change a monthly budget and compare the result with published local wage data. It is the first open-source project of [Universal Basic Tokens](https://github.com/universal-basic-tokens).

## Read the map

For hourly observations, multiply the USD budget by the local exchange rate and divide by gross hourly earnings. Monthly earnings and GDP per capita are separate measures. Check the source year and coverage before comparing countries. GDP per capita cannot tell you what an individual earns.

The live count represents open connections. Fading lights show earlier visits. Cloudflare provides approximate locations. The city archive keeps rounded coordinates and the latest connection minute per city. The app does not store an IP address or device identifier in the archive.

## Run locally

Use Node.js 24. The repository includes the processed data required to run the map. Local development does not connect to the production Pulse room.

    cd atlas
    npm ci
    npm test
    npm run dev

To prepare a static production bundle, run `npm run build:help`. The historical script name is retained for compatibility. The output serves the domain root. Publishing is a separate maintainer action. Pull requests never receive deployment credentials.

## Improve a country entry

Open an issue with the country, source URL, observation year, units and population covered. For a calculation change, add a regression test and show the before and after values. See the [source catalog](https://github.com/universal-basic-tokens/data) and [community guide](https://github.com/universal-basic-tokens/community).

The MIT license covers original code. Third-party datasets, fonts, flags and map layers retain their own terms. See [source notes](atlas/KAYNAKLAR.md).
