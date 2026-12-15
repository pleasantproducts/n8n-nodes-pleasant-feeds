import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { PleasantFeeds } = require('../dist/nodes/PleasantFeeds/PleasantFeeds.node.js');
const { PleasantFeedsApi } = require('../dist/credentials/PleasantFeedsApi.credentials.js');

const node = new PleasantFeeds();
assert.equal(node.description.name, 'pleasantFeeds');
assert.equal(node.description.properties.find(p => p.name === 'feedDomain').options.length, 7);

const creds = new PleasantFeedsApi();
assert.equal(creds.name, 'pleasantFeedsApi');

const fakeThis = {
  getInputData: () => [{ json: {} }],
  getNodeParameter: (name) => {
    const map = { operation: 'getSample', feedDomain: 'seasonalhirefeed.com', state: '', category: '', limit: 3 };
    return map[name];
  },
  helpers: {
    httpRequest: async (opts) => {
      const r = await fetch(opts.url, {
        method: opts.method,
        headers: opts.headers,
        body: JSON.stringify(opts.body),
      });
      assert.equal(r.status, 200);
      return await r.json();
    },
  },
};

const [rows] = await node.execute.call(fakeThis);
assert.ok(rows.length >= 1, 'Expected at least 1 live sample record');
assert.equal(rows[0].json.feed, 'seasonalhirefeed.com');
console.log('PASS: PleasantFeeds n8n node compiled and returned ' + rows.length + ' live rows');
