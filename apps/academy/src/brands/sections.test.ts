/// <reference types="mocha" />

import assert from 'node:assert';

import { BRANDS, brandConfig } from './registry.ts';
import {
  hiddenPaths,
  isSectionHidden,
  isSectionOn,
  SECTION_PATHS,
} from './sections.ts';

const hidden = ['/events', '/dashboard/administration/educator-content'];

describe('isSectionHidden', () => {
  it('hides a section, its pages, with or without the language', () => {
    for (const path of [
      '/events',
      '/events/',
      '/fr/events',
      '/fr/events/123?tab=1',
      '/zh-Hans/events/my-tickets',
      '/en/dashboard/administration/educator-content/42',
    ]) {
      assert.strictEqual(isSectionHidden(path, hidden), true, path);
    }
  });

  it('keeps everything else', () => {
    for (const path of [
      undefined,
      '/',
      '/fr',
      '/fr/courses',
      '/fr/events-archive',
      '/fr/resources/events',
      '/fr/dashboard/administration',
    ]) {
      assert.strictEqual(isSectionHidden(path, hidden), false, String(path));
    }
  });
});

describe('sections', () => {
  it('are all on when the brand sets nothing (Plan ₿ unchanged)', () => {
    for (const section of Object.keys(
      SECTION_PATHS,
    ) as (keyof typeof SECTION_PATHS)[]) {
      assert.strictEqual(isSectionOn(section, {}), true, section);
    }
    assert.deepStrictEqual(hiddenPaths({}), []);
    assert.strictEqual(
      isSectionHidden('/fr/resources/conferences', hiddenPaths({})),
      false,
    );
  });

  it('hide the About page when the academy turns it off', () => {
    const hidden = hiddenPaths({ about: false });
    assert.deepStrictEqual(hidden, ['/about']);
    assert.strictEqual(isSectionHidden('/fr/about', hidden), true);
    assert.strictEqual(isSectionHidden('/about', hidden), true);
    assert.strictEqual(isSectionHidden('/fr/about-x', hidden), false);
  });

  it('hide the URLs of a section set to false, and only those', () => {
    const hidden = hiddenPaths({
      conferences: false,
      labs: false,
      events: true,
    });
    assert.deepStrictEqual(hidden, ['/resources/conferences', '/plan-b-labs']);
    for (const path of [
      '/fr/resources/conferences',
      '/en/resources/conferences/plan-b-forum-2023-42',
      '/plan-b-labs/lightning',
    ]) {
      assert.strictEqual(isSectionHidden(path, hidden), true, path);
    }
    for (const path of ['/fr/resources/podcasts', '/fr/events', '/fr/about']) {
      assert.strictEqual(isSectionHidden(path, hidden), false, path);
    }
  });

  for (const id of Object.keys(BRANDS)) {
    it(`follow the switches of academy ${id}`, () => {
      const { sections } = brandConfig(id).features;
      for (const section of Object.keys(
        SECTION_PATHS,
      ) as (keyof typeof SECTION_PATHS)[]) {
        assert.strictEqual(isSectionOn(section, sections), sections[section]);
        for (const path of SECTION_PATHS[section]) {
          assert.strictEqual(
            isSectionHidden(`/en${path}`, hiddenPaths(sections)),
            !sections[section],
            path,
          );
        }
      }
    });
  }
});
