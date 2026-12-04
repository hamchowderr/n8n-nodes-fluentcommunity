import { NodeConnectionTypes, type INodeType, type INodeTypeDescription } from 'n8n-workflow';
import { listSearch } from './listSearch';
import { spaceFields, spaceOperations } from './resources/space';

export class Fluentcommunity implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'FluentCommunity',
		name: 'fluentcommunity',
		icon: {
			light: 'file:../../icons/fluentcommunity.svg',
			dark: 'file:../../icons/fluentcommunity.dark.svg',
		},
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Manage spaces, members, posts, comments and courses in FluentCommunity',
		defaults: {
			name: 'FluentCommunity',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'fluentcommunityApi', required: true }],
		requestDefaults: {
			// The credential turns these relative paths into the site's REST URL.
			ignoreHttpStatusErrors: true,
			returnFullResponse: true,
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [{ name: 'Space', value: 'space' }],
				default: 'space',
			},
			spaceOperations,
			...spaceFields,
		],
	};

	methods = { listSearch };
}
