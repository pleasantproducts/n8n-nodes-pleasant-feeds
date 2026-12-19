# n8n-nodes-pleasant-feeds

Official [n8n](https://n8n.io) community node for **Pleasant Public-Record Feeds** (operated by Pleasant Products LLC). Pull daily normalized U.S. public-record B2B filings across seven live verticals directly into your n8n workflows and AI agents.

## Supported Verticals

- **New Clinic Feed** (`newclinicfeed.com`) — CMS NPPES newly enumerated dental, med spa, pharmacy, and outpatient clinics.
- **Seasonal Hire Feed** (`seasonalhirefeed.com`) — U.S. DOL FLAG certified H-2B and H-2A seasonal employer filings.
- **Care Facility Feed** (`carefacilityfeed.com`) — CMS and state-licensed home health, hospice, assisted living, and behavioral care facilities.
- **Building Asset Feed** (`buildingassetfeed.com`) — EPA and state commercial underground storage tank (UST) and environmental filings.
- **Site Plan Feed** (`siteplanfeed.com`) — Municipal site plan, rezoning, and commercial development dockets.
- **New Storefront Feed** (`newstorefrontfeed.com`) — Commercial retail and foodservice storefront openings.
- **Operating Raise Feed** (`operatingraisefeed.com`) — SEC EDGAR Form D filings by operating companies (pooled investment funds, SPVs, and REITs excluded).

## Installation

### In n8n (Recommended)

1. Open **Settings -> Community Nodes** in your n8n instance.
2. Select **Install**.
3. Enter `n8n-nodes-pleasant-feeds` and confirm.

### Self-Hosted / Manual

```bash
npm install n8n-nodes-pleasant-feeds
```

## Credentials

The **Get Filings** operation requires a **Pleasant Public-Record Feeds API** credential. The **Get Feed Spec** operation works without credentials.

### How to Obtain an API Key

1. Visit any of the seven feed domains above (for example, `https://newclinicfeed.com`) and start a paid or trial subscription.
2. Open your **Subscriber Portal** (linked from your welcome email or `/portal`).
3. Copy your per-feed Bearer API key (prefixed with `pf_live_...`).

### Configure the Credential in n8n

1. In n8n, go to **Credentials -> New Credential** and search for **Pleasant Public-Record Feeds API**.
2. Select the **Feed Domain** matching the vertical you subscribed to (for example, `newclinicfeed.com`).
3. Paste your `pf_live_...` key into **API Key**.
4. Click **Save** — n8n automatically runs a live test against `GET https://<feedDomain>/api/v1/records?limit=1`.

## Operations

### 1. Get Filings (`getRecords`)

Fetches normalized public-record filings from `GET /api/v1/records` on the **Feed Domain** configured in your **Pleasant Public-Record Feeds API** credential, returning one n8n item per filing.

Parameters:

- **Limit** (number, `1`–`500`, default `50`) — Maximum number of filings to return.
- **Additional Fields**:
  - **State (2-Letter Code)** (`state`) — Optional 2-letter U.S. state filter (e.g., `TX`, `FL`, `NY`).
  - **Category** (`category`) — Optional exact vertical category filter.
  - **Keyword Search** (`q`) — Optional keyword search across entity name, city/address, contact, and filing summary.

### 2. Get Feed Spec (`getFeedSpec`)

Fetches the live OpenAPI specification and endpoint metadata from `GET https://<feedDomain>/openapi-public.json` with no API key required.

Parameters:

- **Feed Vertical** (`feedDomain`) — Select any of the seven public-record verticals above.

## Usage Example

### Daily New Texas Clinics to HubSpot or Slack

1. Add a **Schedule Trigger** node set to run every weekday at `08:00`.
2. Add the **Pleasant Public-Record Feeds** node:
   - **Credential**: Select your configured **Pleasant Public-Record Feeds API** credential (set to `newclinicfeed.com`).
   - **Operation**: `Get Filings`
   - **Limit**: `50`
   - **Additional Fields -> State (2-Letter Code)**: `TX`
3. Connect the output to **HubSpot** (Create/Update Company), **Google Sheets** (Append Row), or **Slack** (Send Message) using fields such as `{{$json.entity_name}}`, `{{$json.city}}`, `{{$json.state}}`, `{{$json.category}}`, and `{{$json.filed_date}}`.

### AI Agent Tool Usage

This node sets `usableAsTool: true`, so you can attach it directly to an n8n **AI Agent** node to let agents query public-record filings or inspect feed OpenAPI specifications on demand.

## Compatibility

- Tested with n8n `1.82.0+` (`n8nNodesApiVersion: 1`).
- Zero external runtime dependencies; uses n8n's built-in HTTP request helpers.

## Resources

- [n8n Community Nodes Documentation](https://docs.n8n.io/integrations/community-nodes/)
- [Source Repository](https://github.com/pleasantproducts/n8n-nodes-pleasant-feeds)
- [Support](mailto:hello@newclinicfeed.com)

## License

MIT — Pleasant Products LLC
