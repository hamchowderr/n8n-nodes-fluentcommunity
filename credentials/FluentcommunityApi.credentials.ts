import type {
	ICredentialDataDecryptedObject,
	ICredentialTestRequest,
	ICredentialType,
	IHttpRequestOptions,
	Icon,
	INodeProperties,
} from 'n8n-workflow';
import { resolveRequest } from '../nodes/Fluentcommunity/shared/connection';

export class FluentcommunityApi implements ICredentialType {
	name = 'fluentcommunityApi';

	displayName = 'FluentCommunity API';

	icon: Icon = {
		light: 'file:../icons/fluentcommunity.svg',
		dark: 'file:../icons/fluentcommunity.dark.svg',
	};

	documentationUrl = 'https://github.com/otaku-solutions/n8n-nodes-fluentcommunity#credentials';

	properties: INodeProperties[] = [
		{
			displayName:
				'Create an application password in WordPress under Users, Profile, Application Passwords. The site must use HTTPS.',
			name: 'setupNotice',
			type: 'notice',
			default: '',
		},
		{
			displayName: 'WordPress URL',
			name: 'url',
			type: 'string',
			default: '',
			required: true,
			placeholder: 'e.g. https://example.com',
			description: 'The address of the WordPress site where FluentCommunity is installed',
		},
		{
			displayName: 'Username',
			name: 'username',
			type: 'string',
			default: '',
			required: true,
			placeholder: 'e.g. nathan',
			description:
				'The WordPress username (the login name, not the email address). The node and the trigger see only what this user can see, so connect a community admin to get every post and member.',
		},
		{
			displayName: 'Application Password',
			name: 'password',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'An application password for that user. The user needs an active FluentCommunity profile; use a community admin to reach every space.',
		},
		{
			displayName: 'URL Style',
			name: 'urlStyle',
			type: 'options',
			options: [
				{
					name: 'Pretty Permalinks (/wp-json/)',
					value: 'pretty',
					description: 'Use for most sites',
				},
				{
					name: 'Plain Permalinks (?rest_route=)',
					value: 'plain',
					description: "Use when the site's permalinks are set to Plain, or /wp-json/ returns 404",
				},
			],
			default: 'pretty',
		},
		{
			displayName: 'Send PUT, PATCH and DELETE as POST',
			name: 'methodOverride',
			type: 'boolean',
			default: false,
			description:
				'Whether to send updates and deletes as POST with an X-HTTP-Method-Override header. Turn on if the host or a firewall blocks PUT or DELETE requests.',
		},
		{
			displayName:
				'If the test returns 401 with the right password, the server may be dropping the Authorization header. Add this line to the site\'s .htaccess: SetEnvIf Authorization "(.*)" HTTP_AUTHORIZATION=$1',
			name: 'authorizationHeaderNotice',
			type: 'notice',
			default: '',
		},
	];

	async authenticate(
		credentials: ICredentialDataDecryptedObject,
		requestOptions: IHttpRequestOptions,
	): Promise<IHttpRequestOptions> {
		return {
			...resolveRequest(credentials, requestOptions),
			auth: {
				username: String(credentials.username ?? ''),
				password: String(credentials.password ?? ''),
			},
		};
	}

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.url}}',
			url: '/feeds/bookmarks',
			qs: { per_page: 1 },
			method: 'GET',
		},
	};
}
