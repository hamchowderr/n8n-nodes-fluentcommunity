import type { INodeProperties } from 'n8n-workflow';
import {
	SORT_DIRECTION_OPTIONS,
	spaceIdLocator,
	spaceLocator,
	userLocator,
} from '../../shared/descriptions';
import {
	getManyFields,
	operationRouting,
	parameterToBody,
	parameterToQuery,
	versionedCollection,
} from '../../shared/routing';

const show = (operation: string[]) => ({ resource: ['spaceMember'], operation });

export const spaceMemberOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['spaceMember'] } },
	options: [
		{
			name: 'Add',
			value: 'add',
			action: 'Add space member',
			description:
				'Add a user to a space, approve their join request, or change the role they hold',
			routing: operationRouting({
				method: 'POST',
				path: '/spaces/{spaceSlug}/members',
				preSend: [parameterToBody('userId', 'user_id')],
			}),
		},
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many space members',
			description: 'List the members of a space, or its join requests',
			routing: operationRouting({
				method: 'GET',
				path: '/spaces/{spaceSlug}/members',
				rootProperty: 'members.data',
			}),
		},
		{
			name: 'Get Non-Members',
			value: 'getNonMembers',
			action: 'Get users not in space',
			description:
				'Search the site users who are not in a space yet, to add them (up to 100). Needs space admin rights.',
			routing: operationRouting({
				method: 'GET',
				path: '/spaces/users/search',
				rootProperty: 'users.data',
				preSend: [parameterToQuery('spaceId', 'space_id')],
			}),
		},
		{
			name: 'Remove',
			value: 'remove',
			action: 'Remove space member',
			description: 'Take a user out of a space. Their posts and comments stay.',
			routing: operationRouting({
				method: 'POST',
				path: '/spaces/{spaceSlug}/members/remove',
				preSend: [parameterToBody('userId', 'user_id')],
			}),
		},
	],
	default: 'add',
};

export const spaceMemberFields: INodeProperties[] = [
	{ ...spaceLocator, displayOptions: { show: show(['add', 'getAll', 'remove']) } },
	{ ...userLocator, displayOptions: { show: show(['add', 'remove']) } },
	{ ...spaceIdLocator, displayOptions: { show: show(['getNonMembers']) } },
	...versionedCollection(
		show(['getNonMembers']),
		{ displayName: 'Filters', name: 'filters', placeholder: 'Add Filter' },
		[
			{
				displayName: 'Search',
				name: 'search',
				type: 'string',
				default: '',
				placeholder: 'e.g. nathan',
				description: 'Matches the display name, or the email for admins who can list users',
				displayOptions: { show: show(['getNonMembers']) },
				routing: { send: { type: 'query', property: 'search' } },
			},
		],
	),
	...getManyFields(show(['getNonMembers']), { paginated: false }),
	{
		displayName: 'Role',
		name: 'role',
		description: 'The role the user gets in the space',
		type: 'options',
		options: [
			{ name: 'Admin', value: 'admin', description: 'Manages the space' },
			{ name: 'Member', value: 'member' },
			{ name: 'Moderator', value: 'moderator', description: 'Moderates posts and comments' },
		],
		default: 'member',
		displayOptions: { show: show(['add']) },
		routing: { send: { type: 'body', property: 'role' } },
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
				description: 'Matches the display name and username',
				type: 'string',
				default: '',
				placeholder: 'e.g. nathan',
				routing: { send: { type: 'query', property: 'search' } },
			},
			{
				displayName: 'Status',
				name: 'status',
				description: 'List active members or pending join requests',
				type: 'options',
				options: [
					{ name: 'Active', value: 'active', description: 'Members of the space' },
					{
						name: 'Join Requests',
						value: 'pending',
						description: 'Pending requests to join. Needs permission to add members.',
					},
				],
				default: 'active',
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
				default: 'created_at',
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
];
