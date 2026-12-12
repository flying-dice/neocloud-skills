"""Serve the extracted Skills assets at NeoCloud's app mount."""

from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import re
from threading import Thread
from urllib.parse import urlsplit

MOUNT = "/apps/skills"


@contextmanager
def serve(public_dir, api):
    class Handler(SimpleHTTPRequestHandler):
        def translate_path(self, path):
            return super().translate_path(path.removeprefix(MOUNT))

        def log_message(self, *_):
            pass

        def dispatch(self):
            path = urlsplit(self.path).path
            if self.command == "GET" and path in (MOUNT, f"{MOUNT}/"):
                # The installed app serves both forms directly.
                self.path = f"{MOUNT}/index.html"
                return super().do_GET()
            if path.startswith(f"{MOUNT}/api/"):
                size = int(self.headers.get("Content-Length", "0"))
                data = json.loads(self.rfile.read(size)) if size else None
                status, result = api.reply(self.command, path.removeprefix(MOUNT), data, self.headers.get("Authorization"))
                body = json.dumps(result).encode("utf-8") if result is not None else b""
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(body)
                return
            if self.command == "GET" and path.startswith(f"{MOUNT}/"):
                return super().do_GET()
            self.send_error(404)

        do_GET = do_POST = do_PUT = do_PATCH = do_DELETE = dispatch

    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=public_dir)) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}{MOUNT}"
        finally:
            server.shutdown()
            thread.join()


LONG = 'longword' * 70
ROOT = '---\ndescription: Repeatable launch checks\nversion: 2.1\ntags: [release, quality]\nowner: Operations\n---\n\n'
BODY = f'# Launch checklist\n\n{LONG}\n\n```text\n{LONG}\n```\n\n<div data-test-raw>Literal HTML</div>\n'


class Skills:
    """Stateful stand-in for the app's HTTP contract, with one-shot failures."""

    def __init__(self):
        self.skills = {
            1: {'id': 1, 'name': 'launch-checks', 'files': [
                self.file(1, 11, 'SKILL.md', ROOT + BODY),
                self.file(1, 12, 'guides/review.md', '# Team review\n\nCheck the release notes.'),
                self.file(1, 13, 'logs/check.txt', 'first line\nsecond line'),
            ]},
            2: {'id': 2, 'name': 'tidy-notes', 'files': [
                self.file(2, 21, 'SKILL.md', '# Tidy notes\n'),
            ]},
        }
        self.requests = []
        self.unexpected = []
        self.failures = {}
        self.next_skill = 3
        self.next_file = 30

    @staticmethod
    def file(skill_id, file_id, path, text=''):
        return dict(skill_id=skill_id, id=file_id, path=path, text=text, revision=1)

    @staticmethod
    def metadata(skill):
        text = skill['files'][0]['text']
        if text.startswith(ROOT):
            return dict(is_front_matter=True, description='Repeatable launch checks', version='2.1',
                        tags=['release', 'quality'], fields={'owner': 'Operations'}, markdown=text[len(ROOT):])
        if text.startswith('---\n'):
            _, front, markdown = text.split('---\n', 2)
            return dict(is_front_matter=True, description=json.loads(front.removeprefix('description: ')),
                        version='', tags=[], fields={}, markdown=markdown)
        return dict(is_front_matter=False, description='', version='', tags=[], fields={}, markdown=text)

    @staticmethod
    def error(status, message):
        return status, {'error': message}

    def reply(self, method, path, data, _authorization):
        self.requests.append((method, path, data))
        if failure := self.failures.pop((method, path), None):
            return self.error(*failure)
        if method == 'GET' and path == '/api/health':
            return 200, {'status': 'ok'}
        if path == '/api/skills' and method == 'GET':
            summaries = []
            for skill in sorted(self.skills.values(), key=lambda item: item['name'].lower()):
                metadata = self.metadata(skill)
                summaries.append(dict(id=skill['id'], name=skill['name'], count=len(skill['files']) - 1,
                                      **{key: metadata[key] for key in ('description', 'version', 'tags')}))
            return 200, {'skills': summaries}
        match = re.fullmatch(r'/api/skills(?:/(\d+)(/files)?(?:/(\d+))?)?', path)
        if match:
            skill_id, files, file_id = match.groups()
            if skill_id is None and method == 'POST':
                name = data['name']
                description = data.get('description', '')
                if any(item['name'] == name for item in self.skills.values()):
                    return self.error(409, f'A skill already has the name “{name}”.')
                if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]{0,63}', name):
                    return self.error(400, 'Start with a letter or digit, for example launch-checks.')
                content = f'# {name}\n'
                if description:
                    content = f'---\ndescription: {json.dumps(description)}\n---\n\n{content}'
                self.next_skill += 1
                self.next_file += 1
                self.skills[self.next_skill] = dict(id=self.next_skill, name=name, files=[
                    self.file(self.next_skill, self.next_file, 'SKILL.md', content)])
                return 201, dict(id=self.next_skill, name=name, file_id=self.next_file)
            if skill_id is not None:
                return self.skill_request(method, int(skill_id), bool(files), file_id, data)
        return self.unhandled(method, path, data)

    def skill_request(self, method, skill_id, files, file_id, data):
        skill = self.skills.get(skill_id)
        if skill is None:
            return self.error(404, 'There is no such skill.')
        if not files:
            if method == 'GET':
                return 200, dict(**skill, metadata=self.metadata(skill))
            if method == 'PATCH':
                if any(item['id'] != skill_id and item['name'] == data['name'] for item in self.skills.values()):
                    return self.error(409, 'A skill already has that name.')
                skill['name'] = data['name']
                return 200, dict(id=skill_id, name=skill['name'], result='renamed')
            if method == 'DELETE':
                del self.skills[skill_id]
                return 204, None
        if method == 'POST' and file_id is None:
            path = data['path']
            if path.startswith('/') or '..' in path.split('/') or path == 'SKILL.md':
                return self.error(400, 'Use a relative path other than SKILL.md.')
            if any(item['path'] == path for item in skill['files']):
                return self.error(409, 'A file already has that path.')
            self.next_file += 1
            created = self.file(skill_id, self.next_file, path, data.get('text', ''))
            skill['files'].append(created)
            return 201, created
        if file_id is not None:
            file = next((item for item in skill['files'] if item['id'] == int(file_id)), None)
            if file is None:
                return self.error(404, 'There is no such file.')
            if method == 'PATCH' and set(data) == {'text', 'revision'}:
                if file['revision'] != data['revision']:
                    return self.error(409, 'This file changed elsewhere. Your draft is still available.')
                file.update(text=data['text'], revision=file['revision'] + 1)
                return 200, file
            if method == 'PATCH' and set(data) == {'path'} and file['path'] != 'SKILL.md':
                file['path'] = data['path']
                return 200, dict(result='renamed', path=file['path'], id=file['id'])
            if method == 'DELETE' and file['path'] != 'SKILL.md':
                skill['files'].remove(file)
                return 204, None
        return self.unhandled(method, f'skill {skill_id}, file {file_id}', data)

    def unhandled(self, method, path, data):
        self.unexpected.append((method, path, data))
        return self.error(405, 'Unexpected fixture request.')


CARD_RELEASE = ('---\ndescription: Verify evidence before publishing a release.\nversion: 1.2.0\ntags: [release, quality]\n---\n\n'
                '# Release check\n\nConfirm the version, evidence and published link.\n\n## Before publishing\n\n'
                '- Confirm the tag matches the release.\n- Open each verification link.\n- Record the exact version in the handover.\n')
CARD_REVIEW = ('---\ndescription: Review a change against its acceptance criteria.\nversion: 1.0.0\ntags: [quality]\n---\n\n'
               '# Review changes\n')
CARD_HANDOVER = '---\ndescription: Summarise work so another person can pick it up.\ntags: [writing]\n---\n\n# Write handover\n'


class CardSkills(Skills):
    """The approved card's three skills (design/2026-12-03-migration-review/07-skills.png), with its front matter and files."""

    def __init__(self):
        super().__init__()
        self.skills = {
            1: {'id': 1, 'name': 'release-check', 'files': [
                self.file(1, 11, 'SKILL.md', CARD_RELEASE),
                self.file(1, 12, 'checks.md', '# Checks\n\n- Tag\n- Links\n'),
                self.file(1, 13, 'rollout.md', '# Rollout\n'),
            ]},
            2: {'id': 2, 'name': 'review-changes', 'files': [
                self.file(2, 21, 'SKILL.md', CARD_REVIEW),
                self.file(2, 22, 'criteria.md', '# Criteria\n'),
            ]},
            3: {'id': 3, 'name': 'write-handover', 'files': [self.file(3, 31, 'SKILL.md', CARD_HANDOVER)]},
        }

    @staticmethod
    def metadata(skill):
        _, front, markdown = skill['files'][0]['text'].split('---\n', 2)
        fields = dict(re.findall(r'^(\w+): (.*)$', front, re.M))
        tags = [tag.strip() for tag in fields.get('tags', '[]').strip('[]').split(',') if tag.strip()]
        return dict(is_front_matter=True, description=fields.get('description', ''), version=fields.get('version', ''),
                    tags=tags, fields={}, markdown=markdown.lstrip('\n'))
