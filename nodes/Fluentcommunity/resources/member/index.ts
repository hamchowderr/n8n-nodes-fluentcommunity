import type { INodeProperties } from 'n8n-workflow';
import {
	MEMBER_SIMPLE_FIELDS,
	MEMBER_STATUS_OPTIONS,
	SORT_DIRECTION_OPTIONS,
	memberLocator,
	userLocator,
	MEMBER_ALL_FIELDS,
} from '../../shared/descriptions';
import { getManyFields, operationRouting, outputFields } from '../../shared/routing';

const show = (operation: string[]) => ({ resource: ['member'], operation });

export const memberOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['member'] } },
	options: [
		{
			name: 'Get',
			value: 'get',
			action: 'Get member',
			description: "Retrieve a member's community profile",
			routing: operationRouting({
				method: 'GET',
				path: '/profile/{username}',
				rootProperty: 'profile',
				simplifyFields: MEMBER_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many members',
			description: 'List the members of the community',
			routing: operationRouting({
				method: 'GET',
				path: '/members',
				rootProperty: 'members.data',
				simplifyFields: MEMBER_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Update',
			value: 'update',
			action: 'Update member',
			description: "Change a member's status: approve, block or reactivate them",
			routing: operationRouting({
				method: 'PATCH',
				path: '/members/{userId}',
				rootProperty: 'member',
				simplifyFields: MEMBER_SIMPLE_FIELDS,
			}),
		},
	],
	default: 'get',
};

export const memberFields: INodeProperties[] = [
	{ ...memberLocator, displayOptions: { show: show(['get']) } },
	{ ...userLocator, displayOptions: { show: show(['update']) } },
	{
		displayName: 'Status',
		name: 'status',
		type: 'options',
		options: MEMBER_STATUS_OPTIONS,
		default: 'active',
		required: true,
		description: 'Needs a community moderator or admin. Community admins cannot be blocked.',
		displayOptions: { show: show(['update']) },
		routing: { send: { type: 'body', property: 'status' } },
	},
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
				displayName: 'Search',
				name: 'search',
				type: 'string',
				default: '',
				placeholder: 'e.g. nathan',
				description: 'Matches the display name, username and profile text',
				routing: { send: { type: 'query', property: 'search' } },
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				options: [...MEMBER_STATUS_OPTIONS, { name: 'Deactivated', value: 'deactivated' }].sort(
					(a, b) => a.name.localeCompare(b.name),
				),
				default: 'active',
				description: 'Only community moderators can list members other than active ones',
				routing: { send: { type: 'query', property: 'status' } },
			},
		],
	},
	{
		displayName: 'Sort',
		name: 'sort',
		type: 'collection',
		placeholder: 'Add Sort',
		default: {},
		displayOptions: { show: show(['getAll']) },
		options: [
			{
				displayName: 'Sort By',
				name: 'sortBy',
				description: 'The field to sort members by',
				type: 'options',
				options: [
					{ name: 'Display Name', value: 'display_name' },
					{ name: 'Joined', value: 'created_at' },
					{ name: 'Last Activity', value: 'last_activity' },
				],
				default: 'last_activity',
				routing: { send: { type: 'query', property: 'sort_by' } },
			},
			{
				displayName: 'Sort Direction',
				name: 'sortDir',
				type: 'options',
				options: SORT_DIRECTION_OPTIONS,
				default: 'DESC',
				description: 'Defaults to descending, except ascending for display name',
				routing: { send: { type: 'query', property: 'sort_dir' } },
			},
		],
	},
	...outputFields(show(['get', 'getAll', 'update']), 'user_id', MEMBER_ALL_FIELDS),
];
