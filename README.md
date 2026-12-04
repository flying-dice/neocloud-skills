# NeoCloud Skills

Skills keeps text bundles consisting of one protected SKILL.md and zero or more other text files. Users can read Markdown or source, browse tags, and edit each file with an explicit save. The agent endpoints list and retrieve skill content without modifying it.

## Run locally

```sh
npm ci --ignore-scripts
npm run build
neocloud dev app
```

The app stores its own files in PostgreSQL. It uses NeoCloud's HTTP, SQL, YAML, JSON and Unicode modules. Framework7 and Markdown-it are locked by package-lock.json and bundled in the release archive.

Run the functional tests on a disposable deployment. The tests create and delete one skill.

```sh
SKILLS_TEST_API=http://127.0.0.1:8080/apps/skills/api/ python3 -m unittest discover -s tests
```

## Port status

The prerelease supports skill and file creation, rename and deletion, reading and explicit per-file saves, tag filtering, search, copying text and read-only agent operations. API checks cover independent file revisions, protections on SKILL.md, prohibited paths and historical agent response copies. Browser checks cover the matched viewports, Markdown preview, source and save.

Full assistive-technology, hardware keyboard, touch and extended malformed input checks remain open. The browser chrome, spacing, and tag styles diverge from UIKit. See the [approval evidence](requirements/approval/index.md) and [requirements vault](requirements/index.md).
