import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class FluentcommunityApi implements ICredentialType {
	name = 'fluentcommunityApi';

	displayName = 'Fluentcommunity API';

	icon: Icon = {
		light: 'file:../icons/fluentcommunity.svg',
		dark: 'file:../icons/fluentcommunity.dark.svg',
	};

	// Link to your community node's README
	documentationUrl = 'https://github.com/org/-fluentcommunity?tab=readme-ov-file#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				'x-api-key': '={{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.example.com/v2',
			url: '/v1/user',
		},
	};
}
