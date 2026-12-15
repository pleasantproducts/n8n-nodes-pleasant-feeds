import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { PleasantFeeds } = require('../dist/nodes/PleasantFeeds/PleasantFeeds.node.js');
const { PleasantFeedsApi } = require('../dist/credentials/PleasantFeedsApi.credentials.js');

const node = new PleasantFeeds();
assert.equal(node.description.name, 'pleasantFeeds');
assert.equal(node.description.usableAsTool, true);
assert.equal(node.description.properties.find(p => p.name === 'feedDomain').options.length, 7);

const creds = new PleasantFeedsApi();
assert.equal(creds.name, 'pleasantFeedsApi');
assert.ok(creds.icon, 'Credentials must declare an icon');

const fakeThis = {
  getInputData: () => [{ json: {} }],
  getNode: () => ({ name: 'Pleasant Public-Record Feeds', type: 'n8n-nodes-pleasant-feeds.pleasantFeeds', typeVersion: 1 }),
  getNodeParameter: (name) => {
    const map = { operation: 'getFeedSpec', feedDomain: 'seasonalhirefeed.com', limit: 3, additionalFields: {} };
    return map[name];
  },
  helpers: {
    httpRequest: async (opts) => {
      const r = await fetch(opts.url, { method: opts.method });
      assert.equal(r.status, 200);
      return await r.json();
    },
  },
};

const [rows] = await node.execute.call(fakeThis);
assert.ok(rows.length === 1, 'Expected OpenAPI spec payload');
assert.equal(rows[0].json.feed, 'seasonalhirefeed.com');
assert.ok(rows[0].json.openapi, 'Expected openapi field');
console.log(`PASS: PleasantFeeds n8n node v1.0.2 compiled and verified live REST spec (${rows[0].json.info?.title})`);
