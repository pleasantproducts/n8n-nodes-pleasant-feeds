import type {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
  Icon,
} from 'n8n-workflow';

export class PleasantFeedsApi implements ICredentialType {
  name = 'pleasantFeedsApi';
  displayName = 'Pleasant Public-Record Feeds API';
  icon: Icon = {
    light: 'file:pleasantFeeds.svg',
    dark: 'file:pleasantFeeds.svg',
  };
  documentationUrl = 'https://newclinicfeed.com/openapi-public.json';
  properties: INodeProperties[] = [
    {
      displayName: 'Feed Domain',
      name: 'feedDomain',
      type: 'options',
      default: 'newclinicfeed.com',
      options: [
        { name: 'New Clinic Feed (NPPES Clinics)', value: 'newclinicfeed.com' },
        { name: 'Seasonal Hire Feed (H-2B / H-2A)', value: 'seasonalhirefeed.com' },
        { name: 'Care Facility Feed (CMS / State Care)', value: 'carefacilityfeed.com' },
        { name: 'Building Asset Feed (EPA UST)', value: 'buildingassetfeed.com' },
        { name: 'Site Plan Feed (Municipal Dockets)', value: 'siteplanfeed.com' },
        { name: 'New Storefront Feed (Retail / Food)', value: 'newstorefrontfeed.com' },
        { name: 'Operating Raise Feed (SEC Form D)', value: 'operatingraisefeed.com' },
      ],
      required: true,
    },
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      description: 'Per-feed subscriber API key (pf_live_...) from your Subscriber Portal.',
      required: true,
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: {
      headers: {
        Authorization: '=Bearer {{$credentials.apiKey}}',
      },
    },
  };

  test: ICredentialTestRequest = {
    request: {
      baseURL: '=https://{{$credentials.feedDomain}}',
      url: '/api/v1/records',
      qs: { limit: 1 },
    },
  };
}
