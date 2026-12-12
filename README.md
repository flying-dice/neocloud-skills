# NeoCloud Skills

Skills keeps text bundles consisting of one protected SKILL.md and zero or more other text files. Read Markdown or source, browse or search by name and description within a tag, and save files individually. The read-only agent endpoints list and retrieve skill content.

## Run and build

```sh
neocloud dev app
```

The window is a Svelte 5 app (`src/`) on the Fleet UI Kit pinned in `package.json`, with Markdown-it bundled. `npm run build` writes the release files to `app/public/`, which is not committed. `npm run dev` serves it with Vite; set `SKILLS_API_ORIGIN` to an installed node to proxy `/api`.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
```

Skills uses site-local PostgreSQL and the permissions declared in `app/neocloud.json`. The release workflow builds the NeoCloud source archive. To build a sealed Linux app with the published neoc 0.4.0-alpha.2 CLI, run:

```sh
neoc build --project app --target linux_x64 --out dist
```

Install the archive on a scratch NeoCloud node and grant its declared APIs, including `@neoc/yaml` for skill front matter. Skills supports both `/apps/skills` and `/apps/skills/`.

## Verify

```sh
python3 scripts/check_requirements.py requirements
SKILLS_TEST_API=http://127.0.0.1:8080/apps/skills/api/ python3 -m unittest discover -s tests
```

Run against a disposable deployment. The API tests create and delete a skill and exercise independent file revisions, SKILL.md protections, path validation and read-only agent responses. See the [requirements vault](requirements/index.md) and the [approved iPhone and iPad baseline](requirements/approval/index.md).
