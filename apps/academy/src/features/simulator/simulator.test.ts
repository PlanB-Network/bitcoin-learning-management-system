/// <reference types="mocha" />

import assert from 'node:assert';

import { PLANB } from '../features.fixture.ts';
import { featureList, findLinkUpgrade } from '../registry.ts';
import { matchSimulatorLink, SIMULATOR_LINK } from './simulator.ts';

const BENCH = { ...SIMULATOR_LINK, origins: ['https://bench.example'] };

describe('matchSimulatorLink', () => {
  it('reads the bench and the mission from a mission URL', () => {
    const local = { ...SIMULATOR_LINK, origins: ['http://localhost:8182'] };
    for (const href of [
      'https://bench.example/m/wallet-onchain/receive',
      'https://bench.example/m/wallet-onchain/receive/',
      'https://bench.example/m/wallet-onchain/receive?lang=fr',
      'https://bench.example/m/wallet-onchain/receive#step-2',
      'https://BENCH.example:443/m/wallet-onchain/receive',
    ]) {
      assert.deepStrictEqual(
        matchSimulatorLink(href, BENCH),
        { bench: 'wallet-onchain', mission: 'receive' },
        href,
      );
    }
    assert.deepStrictEqual(
      matchSimulatorLink('http://localhost:8182/m/a/b', local),
      { bench: 'a', mission: 'b' },
    );
  });

  it('ignores every other link', () => {
    for (const href of [
      '/m/wallet-onchain/receive', // relative: broken on Academy, never upgraded
      'm/wallet-onchain/receive',
      'https://bench.example/m/wallet-onchain',
      'https://bench.example/m/wallet-onchain/receive/extra',
      'https://bench.example/x/m/wallet-onchain/receive',
      'https://bench.example/m/../receive',
      'ftp://bench.example/m/wallet-onchain/receive',
      'javascript:alert(1)//m/a/b',
      'https://planb.academy/courses/btc101',
      'not a url',
    ]) {
      assert.strictEqual(matchSimulatorLink(href, BENCH), null, href);
    }
  });

  it('embeds only the configured origins', () => {
    for (const href of [
      'https://other.example/m/a/b',
      'http://bench.example/m/a/b', // same host, other scheme
      'https://bench.example:8443/m/a/b', // same host, other port
      'https://sub.bench.example/m/a/b',
      'https://bench.example.evil.example/m/a/b',
    ]) {
      assert.strictEqual(matchSimulatorLink(href, BENCH), null, href);
    }
  });

  it('reads a configured origin as an origin, ignores a broken one', () => {
    const config = {
      ...SIMULATOR_LINK,
      origins: ['https://Bench.example/some/path', 'not an origin', 'ftp://x'],
    };
    assert.deepStrictEqual(
      matchSimulatorLink('https://bench.example/m/a/b', config),
      { bench: 'a', mission: 'b' },
    );
    assert.strictEqual(matchSimulatorLink('ftp://x/m/a/b', config), null);
  });

  it('embeds nothing while no origin is configured (the default)', () => {
    const none = { ...SIMULATOR_LINK, origins: PLANB.simulatorOrigins };
    const planb = featureList(PLANB);
    assert.deepStrictEqual(none.origins, []);
    for (const href of [
      'https://bench.example/m/wallet-onchain/receive',
      'https://any.example/m/a/b',
      'http://localhost:8182/m/a/b',
    ]) {
      assert.strictEqual(matchSimulatorLink(href, none), null, href);
      // the registry then leaves the link to upstream's LinkRenderer
      assert.strictEqual(findLinkUpgrade(href, planb), null, href);
    }
  });
});
