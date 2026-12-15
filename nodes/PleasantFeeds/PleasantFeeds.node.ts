import type {
  IDataObject,
  IExecuteFunctions,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
} from 'n8n-workflow';

const FEED_OPTIONS = [
  { name: 'New Clinic Feed (NPPES Dental / Med Spa / Pharmacy)', value: 'newclinicfeed.com' },
  { name: 'Seasonal Hire Feed (DOL H-2B / H-2A Employers)', value: 'seasonalhirefeed.com' },
  { name: 'Care Facility Feed (CMS / State Care Facilities)', value: 'carefacilityfeed.com' },
  { name: 'Building Asset Feed (EPA / State Commercial USTs)', value: 'buildingassetfeed.com' },
  { name: 'Site Plan Feed (Municipal Planning Dockets)', value: 'siteplanfeed.com' },
  { name: 'New Storefront Feed (Retail / Foodservice Openings)', value: 'newstorefrontfeed.com' },
  { name: 'Operating Raise Feed (SEC EDGAR Form D Operating Co.)', value: 'operatingraisefeed.com' },
];

export class PleasantFeeds implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'Pleasant Public-Record Feeds',
    name: 'pleasantFeeds',
    icon: 'file:pleasantFeeds.svg',
    group: ['transform'],
    version: 1,
    subtitle: '={{$parameter["operation"] + " — " + $parameter["feedDomain"]}}',
    description:
      'Fetch daily US public-record B2B opening, permit, healthcare, seasonal hiring, and SEC Form D filings across 7 live verticals.',
    defaults: { name: 'Pleasant Public-Record Feeds' },
    inputs: ['main'],
    outputs: ['main'],
    credentials: [{ name: 'pleasantFeedsApi', required: false, displayOptions: { show: { operation: ['getRecords'] } } }],
    properties: [
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        options: [
          { name: 'Get Filings (Subscriber API)', value: 'getRecords', description: 'Fetch unmasked public-record filings using your subscriber API key', action: 'Get unmasked public-record filings' },
          { name: 'Get Public Sample (No Key Required)', value: 'getSample', description: 'Fetch the live read-only public sample via MCP (3 unmasked proof rows)', action: 'Get public sample filings' },
          { name: 'Get Feed Coverage (No Key Required)', value: 'getCoverage', description: 'Inspect live record counts, states, and categories for a vertical', action: 'Get feed coverage summary' },
        ],
        default: 'getRecords',
      },
      { displayName: 'Feed Vertical', name: 'feedDomain', type: 'options', options: FEED_OPTIONS, default: 'newclinicfeed.com', required: true, description: 'Target Pleasant Products public-record vertical' },
      { displayName: 'State (2-Letter Code)', name: 'state', type: 'string', default: '', placeholder: 'TX', description: 'Optional 2-letter U.S. state filter (e.g. TX, FL, NY)', displayOptions: { show: { operation: ['getRecords', 'getSample'] } } },
      { displayName: 'Category', name: 'category', type: 'string', default: '', description: 'Optional exact category label filter', displayOptions: { show: { operation: ['getRecords', 'getSample'] } } },
      { displayName: 'Keyword Search', name: 'q', type: 'string', default: '', description: 'Optional keyword search across entity, location, contact, and summary', displayOptions: { show: { operation: ['getRecords'] } } },
      { displayName: 'Limit', name: 'limit', type: 'number', typeOptions: { minValue: 1, maxValue: 500 }, default: 50, description: 'Maximum number of filings to return (1-500)', displayOptions: { show: { operation: ['getRecords', 'getSample'] } } },
    ],
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const returnData: INodeExecutionData[] = [];
    for (let i = 0; i < items.length; i++) {
      const operation = this.getNodeParameter('operation', i) as string;
      const feedDomain = this.getNodeParameter('feedDomain', i) as string;
      const baseUrl = 'https://' + feedDomain;
      if (operation === 'getRecords') {
        const state = (this.getNodeParameter('state', i, '') as string).trim();
        const category = (this.getNodeParameter('category', i, '') as string).trim();
        const q = (this.getNodeParameter('q', i, '') as string).trim();
        const limit = this.getNodeParameter('limit', i, 50) as number;
        const qs: IDataObject = { limit };
        if (state) qs.state = state;
        if (category) qs.category = category;
        if (q) qs.q = q;
        const response = (await this.helpers.httpRequestWithAuthentication.call(this, 'pleasantFeedsApi', { method: 'GET', url: baseUrl + '/api/v1/records', qs, json: true })) as { feed?: string; records?: IDataObject[] };
        const records = Array.isArray(response?.records) ? response.records : [];
        for (const rec of records) {
          returnData.push({ json: { feed: response.feed ?? feedDomain, ...rec }, pairedItem: { item: i } });
        }
      } else if (operation === 'getSample' || operation === 'getCoverage') {
        const toolName = operation === 'getSample' ? 'list_recent_filings' : 'get_coverage_summary';
        const args: IDataObject = {};
        if (operation === 'getSample') {
          const state = (this.getNodeParameter('state', i, '') as string).trim();
          const category = (this.getNodeParameter('category', i, '') as string).trim();
          const limit = this.getNodeParameter('limit', i, 10) as number;
          if (state) args.state = state;
          if (category) args.category = category;
          args.limit = Math.min(limit, 10);
        }
        const rpcResp = (await this.helpers.httpRequest({
          method: 'POST',
          url: baseUrl + '/mcp',
          headers: { 'Content-Type': 'application/json' },
          body: { jsonrpc: '2.0', id: i + 1, method: 'tools/call', params: { name: toolName, arguments: args } },
          json: true,
        })) as { result?: { isError?: boolean; structuredContent?: IDataObject; content?: Array<{ text?: string }> } };
        if (rpcResp?.result?.isError) throw new Error(rpcResp.result.content?.[0]?.text ?? ('MCP tool ' + toolName + ' error'));
        const parsed = rpcResp?.result?.structuredContent ?? (rpcResp?.result?.content?.[0]?.text ? (JSON.parse(rpcResp.result.content[0].text) as IDataObject) : {});
        const listRows = Array.isArray(parsed.records) ? (parsed.records as IDataObject[]) : (Array.isArray(parsed.filings) ? (parsed.filings as IDataObject[]) : null);
        if (operation === 'getSample' && listRows) {
          for (const rec of listRows) returnData.push({ json: { feed: feedDomain, ...rec }, pairedItem: { item: i } });
        } else {
          returnData.push({ json: { feed: feedDomain, ...parsed }, pairedItem: { item: i } });
        }
      }
    }
    return [returnData];
  }
}
