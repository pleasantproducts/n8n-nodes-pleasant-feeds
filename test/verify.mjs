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

// Live smoke test against public REST OpenAPI endpoint (no API key needed)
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

// Credential-driven feedDomain test for getRecords (prevents credential/node domain mismatch 401s)
let capturedUrl = '';
const fakeRecordsThis = {
  getInputData: () => [{ json: {} }],
  getNode: () => ({ name: 'Pleasant Public-Record Feeds', type: 'n8n-nodes-pleasant-feeds.pleasantFeeds', typeVersion: 1 }),
  getCredentials: async () => ({ feedDomain: 'carefacilityfeed.com', apiKey: 'pf_live_test' }),
  getNodeParameter: (name) => {
    const map = { operation: 'getRecords', limit: 2, additionalFields: { state: 'MI' } };
    return map[name];
  },
  helpers: {
    httpRequestWithAuthentication: async function (_credName, opts) {
      capturedUrl = opts.url;
      assert.equal(opts.qs.limit, 2);
      assert.equal(opts.qs.state, 'MI');
      return { feed: 'carefacilityfeed.com', records: [{ record_id: 'demo-1' }] };
    },
  },
};
const [recRows] = await node.execute.call(fakeRecordsThis);
assert.equal(capturedUrl, 'https://carefacilityfeed.com/api/v1/records');
assert.equal(recRows.length, 1);
assert.equal(recRows[0].json.feed, 'carefacilityfeed.com');
console.log(`PASS: PleasantFeeds n8n node v1.0.3 compiled and verified live REST spec + credential-driven getRecords (${rows[0].json.info?.title})`);
