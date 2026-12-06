import type { INodeProperties } from 'n8n-workflow';
import { spaceIdLocator } from '../../shared/descriptions';
import { getManyFields, operationRouting } from '../../shared/routing';

const show = (operation: string[]) => ({ resource: ['activity'], operation });

export const activityOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['activity'] } },
	options: [
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many activities',
			description:
				'List recent community activity (new posts and comments) the connected user can see, newest first',
			routing: operationRouting({ method: 'GET', path: '/activities', rootProperty: 'activities.data' }),
		},
	],
	default: 'getAll',
};

export const activityFields: INodeProperties[] = [
	...getManyFields(show(['getAll'])),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: show(['getAll']) },
		options: [
			{
				...spaceIdLocator,
				required: false,
				description: 'Only activity in this space',
				routing: { send: { type: 'query', property: 'context[space_id]' } },
			},
			{
				displayName: 'User ID',
				name: 'userId',
				type: 'number',
				default: 0,
				placeholder: 'e.g. 42',
				description: 'Only activity by this WordPress user',
				routing: { send: { type: 'query', property: 'context[user_id]' } },
			},
		],
	},
];
