# Skills browser acceptance

The suite serves the extracted release archive at NeoCloud's Skills mount and uses a deterministic HTTP fixture for the Skills service. It covers search and tags, reading and copying, large text, responsive navigation, authoring, and recovery from failed loads and saves. The clipboard assertion intercepts the browser clipboard write and checks the exact payload. The suite includes touch and keyboard input in light and dark appearances.

From this repository, using Node 22 and Python 3.13:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
mkdir -p dist/browser-release
archive="$(python3 scripts/package_release.py v0.0.0-ci dist)"
tar -xzf "$archive" -C dist/browser-release
python3 -m venv dist/browser-venv
dist/browser-venv/bin/python -m pip install -r tests/browser/requirements.txt
dist/browser-venv/bin/python -m playwright install chromium
dist/browser-venv/bin/python tests/browser/check_skills.py --browser chromium \
  --public-dir dist/browser-release/public --artifacts dist/browser-artifacts
```

Use `webkit` in both commands to exercise WebKit. The app's Luau HTTP handlers and database are outside this fixture. Their contract is exercised by the separate API integration suite.
