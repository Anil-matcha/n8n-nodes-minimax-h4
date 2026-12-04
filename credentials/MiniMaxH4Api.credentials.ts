import { ICredentialType, INodeProperties } from 'n8n-workflow';

export class MiniMaxH4Api implements ICredentialType {
  name = 'miniMaxH4Api';
  displayName = 'MiniMax H4 (Muapi) API';
  documentationUrl = 'https://muapi.ai/access-keys';
  properties: INodeProperties[] = [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      required: true,
      description: 'Muapi API key from https://muapi.ai/access-keys',
    },
  ];
}
