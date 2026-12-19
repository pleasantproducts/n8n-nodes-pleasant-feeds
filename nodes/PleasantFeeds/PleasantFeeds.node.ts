import {
  NodeApiError,
  NodeConnectionTypes,
  NodeOperationError,
  type IDataObject,
  type IExecuteFunctions,
  type INodeExecutionData,
  type INodeType,
  type INodeTypeDescription,
  type JsonObject,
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
    icon: {
      light: 'file:pleasantFeeds.svg',
      dark: 'file:pleasantFeeds.svg',
    },
    group: ['transform'],
    version: 1,
    usableAsTool: true,
    subtitle: '={{$parameter["operation"] === "getFeedSpec" ? "Get Feed Spec — " + $parameter["feedDomain"] : "Get Filings"}}',
    description:
      'Fetch daily US public-record B2B opening, permit, healthcare, seasonal hiring, and SEC Form D filings across 7 live verticals.',
    defaults: {
      name: 'Pleasant Public-Record Feeds',
    },
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    credentials: [
      {
        name: 'pleasantFeedsApi',
        required: true,
        displayOptions: {
          show: {
            operation: ['getRecords'],
          },
        },
      },
    ],
    properties: [
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        options: [
          {
            name: 'Get Filings',
            value: 'getRecords',
            description: 'Fetch unmasked public-record filings using your subscriber API key',
            action: 'Get unmasked public record filings',
          },
          {
            name: 'Get Feed Spec',
            value: 'getFeedSpec',
            description: 'Fetch the live OpenAPI feed specification and endpoint metadata without an API key',
            action: 'Get feed specification',
          },
        ],
        default: 'getRecords',
      },
      {
        displayName: 'Feed Vertical',
        name: 'feedDomain',
        type: 'options',
        options: FEED_OPTIONS,
        default: 'newclinicfeed.com',
        required: true,
        description: 'Target Pleasant Products public-record vertical',
        displayOptions: {
          show: {
            operation: ['getFeedSpec'],
          },
        },
      },
      {
        displayName: 'Limit',
        name: 'limit',
        type: 'number',
        typeOptions: {
          minValue: 1,
          maxValue: 500,
        },
        default: 50,
        description: 'Max number of results to return',
        displayOptions: {
          show: {
            operation: ['getRecords'],
          },
        },
      },
      {
        displayName: 'Additional Fields',
        name: 'additionalFields',
        type: 'collection',
        placeholder: 'Add Field',
        default: {},
        displayOptions: {
          show: {
            operation: ['getRecords'],
          },
        },
        options: [
          {
            displayName: 'State (2-Letter Code)',
            name: 'state',
            type: 'string',
            default: '',
            placeholder: 'TX',
            description: 'Optional 2-letter U.S. state filter (e.g. TX, FL, NY).',
          },
          {
            displayName: 'Category',
            name: 'category',
            type: 'string',
            default: '',
            description: 'Optional exact category label filter',
          },
          {
            displayName: 'Keyword Search',
            name: 'q',
            type: 'string',
            default: '',
            description: 'Optional keyword search across entity, location, contact, and summary',
          },
        ],
      },
    ],
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const returnData: INodeExecutionData[] = [];

    for (let i = 0; i < items.length; i++) {
      const operation = this.getNodeParameter('operation', i) as string;

      try {
        if (operation === 'getRecords') {
          const credentials = await this.getCredentials('pleasantFeedsApi');
          const feedDomain = String(credentials.feedDomain ?? 'newclinicfeed.com').trim();
          const baseUrl = `https://${feedDomain}`;
          const limit = this.getNodeParameter('limit', i, 50) as number;
          const additional = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
          const state = String(additional.state ?? '').trim();
          const category = String(additional.category ?? '').trim();
          const q = String(additional.q ?? '').trim();

          const qs: IDataObject = { limit };
          if (state) qs.state = state;
          if (category) qs.category = category;
          if (q) qs.q = q;

          const response = (await this.helpers.httpRequestWithAuthentication.call(
            this,
            'pleasantFeedsApi',
            {
              method: 'GET',
              url: `${baseUrl}/api/v1/records`,
              qs,
              json: true,
            },
          )) as { feed?: string; records?: IDataObject[] };

          const records = Array.isArray(response?.records) ? response.records : [];
          for (const rec of records) {
            returnData.push({
              json: {
                feed: response.feed ?? feedDomain,
                ...rec,
              },
              pairedItem: { item: i },
            });
          }
        } else if (operation === 'getFeedSpec') {
          const feedDomain = this.getNodeParameter('feedDomain', i) as string;
          const baseUrl = `https://${feedDomain}`;
          const spec = (await this.helpers.httpRequest({
            method: 'GET',
            url: `${baseUrl}/openapi-public.json`,
            json: true,
          })) as IDataObject;

          returnData.push({
            json: {
              feed: feedDomain,
              ...spec,
            },
            pairedItem: { item: i },
          });
        } else {
          throw new NodeOperationError(this.getNode(), `Unsupported operation: ${operation}`, {
            itemIndex: i,
          });
        }
      } catch (error) {
        if (error instanceof NodeOperationError) {
          throw new NodeOperationError(this.getNode(), error.message, { itemIndex: i });
        }
        throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
      }
    }

    return [returnData];
  }
}
