"""Browser acceptance against the actual packaged Skills frontend."""

import argparse
from pathlib import Path
import re

from playwright.sync_api import expect, sync_playwright

from fixture import BODY, ROOT, CardSkills, Skills, serve


def button(page, name):
    return page.get_by_role('button', name=name, exact=True)


def tab(page, name):
    return page.get_by_role('tab', name=name, exact=True)


def row(page, text):
    return page.locator('#library').get_by_role('button', name=text).filter(visible=True)


def skill(page, name):
    return page.locator('#skill-list').get_by_role('button').filter(has_text=name)


def action(page, name):
    button(page, 'Skill actions').filter(visible=True).click()
    page.get_by_role('menu').get_by_text(name, exact=True).click()


def submit(page, name):
    page.locator('#prompt').get_by_role('button', name=name, exact=True).click()


def no_overflow(page):
    assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
    assert page.evaluate('visualViewport.scale === 1')


def browse(page, url):
    page.goto(url)
    expect(skill(page, 'launch-checks')).to_be_visible()
    expect(skill(page, 'tidy-notes')).to_be_visible()
    assert page.locator('#skill-list').get_by_role('button').count() == 2
    button(page, 'Find a skill').click()
    query = page.get_by_role('searchbox', name='Find a skill')
    query.fill('REPEATABLE')
    expect(skill(page, 'launch-checks')).to_be_visible()
    expect(skill(page, 'tidy-notes')).to_have_count(0)
    query.fill('missing phrase')
    expect(page.locator('#skill-list')).to_contain_text('missing phrase')
    query.fill('')
    row(page, re.compile('^quality')).click()
    expect(page.get_by_role('heading', name='quality')).to_be_visible()
    expect(skill(page, 'tidy-notes')).to_have_count(0)
    target = skill(page, 'launch-checks')
    target.focus()
    page.keyboard.press('Enter')
    expect(page.get_by_role('heading', name='Launch checklist')).to_be_visible()
    expect(page.locator('#skill-detail article')).to_contain_text('Literal HTML')
    expect(page.locator('#skill-detail [data-test-raw]')).to_have_count(0)
    expect(page.get_by_text('Operations', exact=False)).to_be_visible()
    expect(page.get_by_text('Repeatable launch checks', exact=True).last).to_be_visible()
    expect(page.locator('#skill-detail textarea')).to_have_count(0)
    action(page, 'Copy Text')
    expect(page.get_by_role('status').filter(has_text=re.compile('copied', re.I))).to_be_visible()
    assert page.evaluate('window.copiedSkillText') == ROOT + BODY
    tab(page, 'Source').click()
    expect(page.locator('#skill-detail article')).to_contain_text('version: 2.1')
    expect(page.locator('#skill-detail article')).to_contain_text('description: Repeatable launch checks')
    button(page, 'Open guides/review.md').click()
    expect(page.get_by_role('heading', name='Team review')).to_be_visible()
    tab(page, 'Source').click()
    expect(page.locator('#skill-detail article')).to_contain_text('# Team review')
    no_overflow(page)


def touch_reading(page, url, output, label):
    page.goto(url)
    row(page, re.compile('^All Skills')).tap()
    expect(skill(page, 'launch-checks')).to_be_visible()
    skill(page, 'launch-checks').tap()
    expect(page.get_by_role('heading', name='Launch checklist')).to_be_visible()
    pre = page.locator('#skill-detail pre')
    assert pre.evaluate('(el) => el.scrollWidth > el.clientWidth')
    no_overflow(page)
    if output:
        page.screenshot(path=output / f'{label}.png')
    tab(page, 'Source').tap()
    expect(page.locator('#skill-detail article')).to_contain_text('version: 2.1')
    no_overflow(page)
    button(page, 'Open logs/check.txt').tap()
    expect(page.locator('#skill-detail article')).to_contain_text('second line')
    expect(tab(page, 'Preview')).to_have_count(0)
    page.get_by_role('button', name=re.compile('^Back(?:$| to launch-checks)')).filter(visible=True).tap()
    expect(page.get_by_role('heading', name='Launch checklist')).to_be_visible()
    button(page, 'Back').tap()
    expect(skill(page, 'launch-checks')).to_have_attribute('aria-current', 'true')
    expect(page.locator('#skill-detail')).not_to_be_visible()
    button(page, 'Library').tap()
    expect(row(page, re.compile('^All Skills'))).to_be_visible()


def tablet_library(page, url):
    page.goto(url + '/')
    expect(skill(page, 'launch-checks')).to_be_visible()
    skill(page, 'launch-checks').tap()
    expect(skill(page, 'tidy-notes')).to_be_visible()
    expect(page.get_by_role('heading', name='Launch checklist')).to_be_visible()
    button(page, 'Library').tap()
    row(page, re.compile('^release')).tap()
    expect(page.get_by_role('heading', name='release')).to_be_visible()
    expect(skill(page, 'tidy-notes')).to_have_count(0)
    expect(page.get_by_role('heading', name='Launch checklist')).to_be_visible()
    no_overflow(page)


def library_tag_legibility(page, url, api):
    short_tag = 'engineering'
    long_tag = 'engineering-release-validation-notes-and-other-very-long-tags'

    def tagged_metadata(skill):
        metadata = Skills.metadata(skill)
        if skill['id'] == 1:
            metadata['tags'].extend((short_tag, long_tag))
        return metadata

    api.metadata = tagged_metadata
    page.goto(url)
    page.evaluate('document.fonts.ready')
    short_row = page.get_by_test_id(f'skills-library-row-tag-{short_tag}')
    short_label = page.get_by_test_id(f'skills-library-label-tag-{short_tag}')
    long_label = page.get_by_test_id(f'skills-library-label-tag-{long_tag}')
    all_skills = page.get_by_test_id('skills-library-row-all')
    for width in (980, 900):
        page.set_viewport_size(dict(width=width, height=640))
        assert short_row.bounding_box()['height'] >= 44
        assert short_label.evaluate('label => label.scrollWidth <= label.clientWidth')
        short_row.click()
        expect(short_row).to_have_attribute('aria-current', 'true')
        assert short_label.evaluate('label => label.scrollWidth <= label.clientWidth')
        assert long_label.evaluate("""label => {
            const style = getComputedStyle(label);
            return style.whiteSpace === 'nowrap' && style.textOverflow === 'ellipsis'
                && label.scrollWidth > label.clientWidth;
        }""")
        no_overflow(page)
        all_skills.click()


def recovery(page, url, api):
    api.failures['GET', '/api/skills'] = (503, 'The skill library is offline.')
    page.goto(url)
    expect(page.get_by_text('The skill library is offline.', exact=True).filter(visible=True).first).to_be_visible()
    button(page, 'Try Again').click()
    expect(skill(page, 'launch-checks')).to_be_visible()
    skill(page, 'launch-checks').click()
    action(page, 'Edit')
    draft = page.get_by_role('textbox', name='File text')
    original = ROOT + BODY
    expect(draft).to_have_value(original)
    expect(button(page, 'Save')).to_be_disabled()
    draft.fill('x' * 200_001)
    expect(button(page, 'Save')).to_be_disabled()
    expect(page.locator('#editor footer')).to_contain_text('200,000')
    draft.fill(original + '\n## Verify the report\n')
    api.failures['PATCH', '/api/skills/1/files/11'] = (503, 'The host refused this save.')
    button(page, 'Save').click()
    expect(page.get_by_role('alert').filter(has_text='The host refused this save.')).to_be_visible()
    expect(draft).to_have_value(original + '\n## Verify the report\n')
    assert api.skills[1]['files'][0]['text'] == original
    draft.fill(original + '\n## Updated report\n')
    expect(page.get_by_text('The host refused this save.', exact=True)).to_have_count(0)
    page.keyboard.press('Escape')
    submit(page, 'Keep Editing')
    expect(draft).to_have_value(original + '\n## Updated report\n')
    tab(page.locator('#editor'), 'Preview').click()
    expect(page.get_by_role('heading', name='Updated report')).to_be_visible()
    button(page, 'Save').click()
    expect(page.get_by_role('heading', name='Updated report')).to_be_visible()
    expect(draft).to_have_count(0)
    assert api.skills[1]['files'][0]['revision'] == 2
    assert api.skills[1]['files'][1]['text'].startswith('# Team review')
    action(page, 'Edit')
    draft.fill('A draft to discard')
    button(page, 'Cancel').filter(visible=True).last.click()
    submit(page, 'Discard Changes')
    expect(draft).to_have_count(0)
    expect(page.get_by_role('heading', name='Updated report')).to_be_visible()
    page.reload()
    skill(page, 'launch-checks').click()
    expect(page.get_by_role('heading', name='Updated report')).to_be_visible()


def author(page, url, api):
    page.goto(url)
    expect(skill(page, 'launch-checks')).to_be_visible()
    button(page, 'Add Skill').click()
    name = page.get_by_label('Name', exact=True)
    expect(name).to_be_visible()
    expect(button(page, 'Add').last).to_be_disabled()
    name.fill('launch-checks')
    submit(page, 'Add')
    expect(page.get_by_role('alert').filter(has_text='launch-checks')).to_be_visible()
    name.fill('ops-guide')
    page.get_by_label('Description', exact=True).fill('Notes: "Ready"')
    submit(page, 'Add')
    expect(skill(page, 'ops-guide')).to_be_visible()
    expect(page.locator('#skill-detail')).to_contain_text('Notes: "Ready"')
    action(page, 'Rename Skill')
    expect(name).to_have_value('ops-guide')
    name.fill('ops-reference')
    submit(page, 'Rename')
    expect(skill(page, 'ops-reference')).to_be_visible()
    action(page, 'Add File')
    path = page.get_by_label('Path', exact=True)
    path.fill('../outside')
    expect(page.get_by_role('alert').filter(has_text=re.compile('path', re.I))).to_be_visible()
    expect(button(page, 'Add')).to_be_disabled()
    path.fill('docs/workflow.md')
    submit(page, 'Add')
    draft = page.get_by_role('textbox', name='File text')
    expect(draft).to_be_visible()
    draft.fill('# Release workflow')
    button(page, 'Save').click()
    expect(page.get_by_role('heading', name='Release workflow')).to_be_visible()
    action(page, 'Rename File')
    expect(path).to_have_value('docs/workflow.md')
    path.fill('docs/steps.md')
    submit(page, 'Rename')
    expect(page.locator('#skill-detail').get_by_role('heading', name='docs/steps.md')).to_be_visible()
    action(page, 'Delete File')
    expect(page.get_by_text(re.compile('Delete.*docs/steps.md'))).to_be_visible()
    submit(page, 'Delete')
    expect(button(page, 'Open docs/steps.md')).to_have_count(0)
    action(page, 'Delete Skill')
    expect(page.get_by_text(re.compile('Agents given this skill earlier keep their copy'))).to_be_visible()
    submit(page, 'Cancel')
    expect(skill(page, 'ops-reference')).to_be_visible()
    action(page, 'Delete Skill')
    submit(page, 'Delete')
    expect(skill(page, 'ops-reference')).to_have_count(0)
    assert len(api.skills) == 2


def workspace_geometry(page, url, output, label):
    page.goto(url)
    library = page.get_by_test_id('skills-library')
    skills = page.get_by_test_id('skills-list-pane')
    reader = page.get_by_test_id('skills-reader')
    width = page.viewport_size['width']
    if width >= 900:
        expect(library).to_be_visible()
        expect(skill(page, 'launch-checks')).to_be_visible()
        expected_library = min(230, max(165, width * .192))
        expected_list = min(294, max(226, width * .252))
        assert abs(skills.bounding_box()['x'] - expected_library) <= 1
        assert abs(reader.bounding_box()['x'] - expected_library - expected_list) <= 1
    elif width >= 700:
        expect(library).to_be_hidden()
        expect(skill(page, 'launch-checks')).to_be_visible()
        assert abs(reader.bounding_box()['x'] - 260) <= 1
        toggle = page.get_by_test_id('skills-library-toggle')
        toggle.click()
        expect(library).to_be_visible()
        assert abs(library.bounding_box()['width'] - 238) <= 1
        page.keyboard.press('Escape')
        expect(toggle).to_be_focused()
        skill(page, 'launch-checks').click()
    else:
        expect(library).to_be_visible()
        expect(skills).to_be_hidden()
        row(page, re.compile('^All Skills')).click()
        expect(skills).to_be_visible()
        expect(library).to_be_hidden()
        skill(page, 'launch-checks').click()
        expect(reader).to_be_visible()
        expect(skills).to_be_hidden()
        back = page.get_by_test_id('skills-reader-back')
        toolbar = back.locator('..').bounding_box()
        contents = back.locator('[part="content"]').bounding_box()
        assert abs(contents['y'] + contents['height'] / 2 - toolbar['y'] - toolbar['height'] / 2) <= 1
    expect(page.get_by_role('heading', name='Launch checklist')).to_be_visible()
    no_overflow(page)
    if output:
        page.evaluate('document.fonts.ready')
        page.screenshot(path=output / f'{label}.png', animations='disabled', caret='hide')


HIT_AREA = """element => {
    const rect = element.getBoundingClientRect();
    const owns = hit => { for (let node = hit; node; node = node.parentNode || node.host) if (node === element) return true; return false; };
    const reach = (dx, dy) => {
        let n = 0;
        while (n < 40 && owns(document.elementFromPoint(rect.x + rect.width / 2 + dx * (n + 1), rect.y + rect.height / 2 + dy * (n + 1)))) n++;
        return n;
    };
    return { height: rect.height, hitHeight: reach(0, -1) + reach(0, 1) + 1, hitWidth: Math.min(rect.width, reach(-1, 0) + reach(1, 0) + 1) };
}"""


def box(locator):
    return locator.evaluate('element => element.getBoundingClientRect().toJSON()')


def card_geometry(page, url, output, label):
    """The approved card's three skills at the card's own iPad and iPhone sizes, measured against the card."""
    page.goto(url)
    page.evaluate('document.fonts.ready')
    phone = page.viewport_size['width'] < 700
    if phone:
        row(page, re.compile('^All Skills')).click()
    target = skill(page, 'release-check')
    target.click()
    expect(page.get_by_role('heading', name='Release check')).to_be_visible()
    if not phone:
        # Opening a skill beside the list keeps focus on its row (the reader shows it; nothing hid the row).
        page.wait_for_timeout(300)
        expect(target).to_be_focused()
        rows = page.locator('#skill-list .ui-list-row')
        expect(rows).to_have_count(3)
        count = box(page.locator('.count'))
        head = box(page.locator('#list-pane .ui-workspace-pane-header'))
        tops = [box(rows.nth(index))['y'] for index in range(3)]
        # The card at 1032: the count centred at 57.5, the hairline at 80, rows from 91 on a 119 pt pitch.
        assert abs(count['y'] + count['height'] / 2 - 57.5) <= 1, count
        assert abs(head['bottom'] - 81) <= 1, head
        assert abs(tops[0] - 91) <= 1 and all(abs(b - a - 119) <= 1 for a, b in zip(tops, tops[1:])), tops
        # Footnote 13/18 descriptions, each shown whole on two lines.
        for subtitle in page.locator('#skill-list .ui-list-subtitle').all():
            assert subtitle.evaluate("""element => getComputedStyle(element).fontSize === '13px'
                && getComputedStyle(element).lineHeight === '18px' && element.scrollHeight <= element.clientHeight + 1""")
        # The reader: its hairline at 56 and the 48 pt hero 21 under it, as on the card.
        assert abs(box(page.locator('#reader-pane .ui-workspace-pane-header'))['bottom'] - 57) <= 1
        assert abs(box(page.locator('.hero'))['y'] - 78) <= 1
    else:
        # The iPhone card: the title centred between the round buttons, Before publishing on the paragraphs' 10.
        title = box(page.locator('#detail-heading'))
        assert abs(title['x'] + title['width'] / 2 - page.viewport_size['width'] / 2) <= 1, title
    paragraph = box(page.locator('#skill-detail .ui-prose > p').first)
    heading = box(page.get_by_role('heading', name='Before publishing'))
    assert abs(heading['y'] - paragraph['bottom'] - 10) <= 0.5, (paragraph, heading)
    # The card's 24 pt tags and 32 pt Preview/Source stay drawn at that size, each a 44 pt target.
    controls = page.locator('#skill-detail .properties button.ui-pill').all() + [page.locator('#skill-detail .mode')]
    for control in controls:
        control.scroll_into_view_if_needed()
        area = control.evaluate(HIT_AREA)
        assert area['height'] in (24, 32) and area['hitHeight'] >= 44 and area['hitWidth'] >= 44, area
    page.locator('#skill-detail .mode').evaluate('element => element.scrollIntoView({ block: "center" })')
    mode = box(page.locator('#skill-detail .mode'))
    page.mouse.click(mode['x'] + mode['width'] * 0.75, mode['y'] - 5)
    expect(page.locator('#skill-detail article')).to_contain_text('version: 1.2.0')
    no_overflow(page)
    if output:
        page.evaluate('document.activeElement?.blur()')
        page.screenshot(path=output / f'{label}.png', animations='disabled', caret='hide')


def run(browser, public, artifacts):
    cases = [
        ('desktop-geometry', dict(width=1000, height=660), 'light', workspace_geometry),
        ('library-tag-legibility-light', dict(width=980, height=640), 'light', library_tag_legibility),
        ('library-tag-legibility-dark', dict(width=980, height=640), 'dark', library_tag_legibility),
        ('tablet-wide-geometry', dict(width=1032, height=1376), 'light', workspace_geometry),
        ('card-ipad', dict(width=1032, height=1376), 'light', card_geometry),
        ('card-iphone', dict(width=393, height=852), 'light', card_geometry),
        ('tablet-overlay-geometry', dict(width=834, height=1194), 'dark', workspace_geometry),
        ('phone-geometry', dict(width=402, height=874), 'light', workspace_geometry),
        ('phone-landscape-geometry', dict(width=852, height=393), 'dark', workspace_geometry),
        ('wide-light', dict(width=1032, height=1376), 'light', browse),
        ('phone-light', dict(width=402, height=874), 'light', touch_reading),
        ('tablet-dark', dict(width=820, height=1180), 'dark', tablet_library),
        ('minimum-dark', dict(width=360, height=420), 'dark', touch_reading),
        ('recovery', dict(width=1032, height=840), 'dark', recovery),
        ('author', dict(width=1032, height=840), 'light', author),
    ]
    failures = []
    for label, viewport, theme, check in cases:
        context = browser.new_context(viewport=viewport, color_scheme=theme,
                                      has_touch=check in (tablet_library, touch_reading, card_geometry)
                                      or (check == workspace_geometry and label != 'desktop-geometry'))
        context.set_default_timeout(4000)
        page = context.new_page()
        page.add_init_script("""Object.defineProperty(navigator.clipboard, 'writeText', {
            value: async text => { window.copiedSkillText = text; }
        });""")
        errors = []
        failed_assets = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('response', lambda response: failed_assets.append(response.url)
                if response.status >= 400 and '/api/' not in response.url else None)
        api = CardSkills() if check == card_geometry else Skills()
        try:
            with serve(public, api) as url:
                if check in (touch_reading, workspace_geometry, card_geometry):
                    check(page, url + '/', artifacts, label)
                elif check in (browse, tablet_library):
                    check(page, url)
                else:
                    check(page, url + '/', api)
            assert not (api.unexpected or errors or failed_assets), (api.unexpected, errors, failed_assets)
            print(f'PASS {label}')
        except Exception as failure:
            if artifacts:
                page.screenshot(path=artifacts / f'{label}-failed.png', timeout=4000)
            failures.append(f'{label}: {failure}\nAsset failures: {failed_assets}\nScript errors: {errors}')
        finally:
            context.close()
    if failures:
        raise AssertionError('\n\n'.join(failures))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=('chromium', 'webkit'), required=True)
    parser.add_argument('--public-dir', type=Path, required=True)
    parser.add_argument('--artifacts', type=Path)
    parser.add_argument('--executable', type=Path, help='Optional local browser binary')
    options = parser.parse_args()
    if options.artifacts:
        options.artifacts.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = getattr(playwright, options.browser).launch(executable_path=options.executable)
        try:
            run(browser, options.public_dir, options.artifacts)
        finally:
            browser.close()


if __name__ == '__main__':
    main()
