import type { INodeProperties } from 'n8n-workflow';
import {
	SPACE_PRIVACY_OPTIONS,
	SPACE_SIMPLE_FIELDS,
	spaceIdLocator,
	spaceLocator,
	SPACE_ALL_FIELDS,
} from '../../shared/descriptions';
import { getManyFields, jsonToBody, operationRouting, outputFields } from '../../shared/routing';

const show = (operation: string[]) => ({ resource: ['space'], operation });

export const spaceOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['space'] } },
	options: [
		{
			name: 'Create',
			value: 'create',
			action: 'Create space',
			description: 'Add a new space, with you as its first admin',
			routing: operationRouting({
				method: 'POST',
				path: '/spaces',
				rootProperty: 'space',
				simplifyFields: SPACE_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Delete',
			value: 'delete',
			action: 'Delete space',
			description: 'Permanently remove a space with every post, comment and membership in it',
			routing: operationRouting({ method: 'DELETE', path: '/spaces/{spaceSlug}', deleted: true }),
		},
		{
			name: 'Delete by ID',
			value: 'deleteById',
			action: 'Delete space by ID',
			description: 'Permanently remove a space, chosen by its numeric ID, with every post, comment and membership in it',
			routing: operationRouting({ method: 'DELETE', path: '/spaces/{spaceId}/by-id', deleted: true }),
		},
		{
			name: 'Discover',
			value: 'discover',
			action: 'Discover spaces',
			description: 'List the spaces the connected user can join or has joined, as on the Spaces page',
			routing: operationRouting({
				method: 'GET',
				path: '/spaces/discover',
				rootProperty: 'spaces.data',
				simplifyFields: SPACE_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Get',
			value: 'get',
			action: 'Get space',
			description: 'Retrieve a space with its settings and your permissions in it',
			routing: operationRouting({
				method: 'GET',
				path: '/spaces/{spaceSlug}/by-slug',
				rootProperty: 'space',
				simplifyFields: SPACE_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Get Email Preferences',
			value: 'getEmailPreferences',
			action: 'Get space email preferences',
			description: "Get which emails the connected user receives about a space's new posts and announcements",
			routing: operationRouting({ method: 'GET', path: '/spaces/{spaceSlug}/email-pref' }),
		},
		{
			name: 'Get Joined',
			value: 'getJoined',
			action: 'Get joined spaces',
			description: 'List the spaces the connected user is an active member of, by name',
			routing: operationRouting({
				method: 'GET',
				path: '/spaces',
				rootProperty: 'spaces',
				simplifyFields: SPACE_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Get Lock Screen',
			value: 'getLockScreen',
			action: 'Get space lock screen',
			description: 'Get what a space shows to people who are not members yet',
			routing: operationRouting({
				method: 'GET',
				path: '/spaces/{spaceSlug}/lockscreens',
				rootProperty: 'lockscreen',
			}),
		},
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many spaces',
			description: 'List the spaces you can see',
			routing: operationRouting({
				method: 'GET',
				path: '/spaces/all-spaces',
				rootProperty: 'spaces.data',
				simplifyFields: SPACE_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Get Many With Courses',
			value: 'getAllWithCourses',
			action: 'Get many spaces and courses',
			description:
				'List every space and course in the community, in sidebar order, whatever their privacy. Needs community admin rights.',
			routing: operationRouting({
				method: 'GET',
				path: '/admin/all_space_courses',
				rootProperty: 'all_spaces',
				simplifyFields: SPACE_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Get Menu',
			value: 'getMenu',
			action: 'Get space menu',
			description: "List the items of a space's top menu, including hidden ones",
			routing: operationRouting({
				method: 'GET',
				path: '/spaces/{spaceSlug}/primary-menu',
				rootProperty: 'menu_items',
			}),
		},
		{
			name: 'Get Meta Settings',
			value: 'getMetaSettings',
			action: 'Get space meta settings',
			description: "Get a space's extra settings that add-ons register, if any",
			routing: operationRouting({
				method: 'GET',
				path: '/spaces/{spaceSlug}/meta-settings',
				rootProperty: 'meta_settings',
			}),
		},
		{
			name: 'Join',
			value: 'join',
			action: 'Join space',
			description:
				'Join a space as the connected user, or send a join request when the space needs approval',
			routing: operationRouting({ method: 'POST', path: '/spaces/{spaceSlug}/join' }),
		},
		{
			name: 'Leave',
			value: 'leave',
			action: 'Leave space',
			description: 'Leave a space as the connected user',
			routing: operationRouting({ method: 'POST', path: '/spaces/{spaceSlug}/leave' }),
		},
		{
			name: 'Mark as Seen',
			value: 'markSeen',
			action: 'Mark space as seen',
			description: "Clear the space's unread marker for the connected user",
			routing: operationRouting({ method: 'POST', path: '/spaces/{spaceSlug}/mark-seen' }),
		},
		{
			name: 'Update',
			value: 'update',
			action: 'Update space',
			description:
				"Change a space's name, description, privacy or group. Returns FluentCommunity's message and the space's address.",
			routing: operationRouting({
				method: 'PUT',
				path: '/spaces/{spaceSlug}/by-slug',
			}),
		},
		{
			name: 'Update Email Preferences',
			value: 'updateEmailPreferences',
			action: 'Update space email preferences',
			description: "Choose which emails the connected user receives about a space's posts",
			routing: operationRouting({ method: 'POST', path: '/spaces/{spaceSlug}/email-pref' }),
		},
		{
			name: 'Update Links',
			value: 'updateLinks',
			action: 'Update space links',
			description: "Replace the custom links shown in a space's sidebar",
			routing: operationRouting({
				method: 'POST',
				path: '/spaces/{spaceSlug}/links',
				rootProperty: 'links',
				preSend: [jsonToBody('links', 'links')],
			}),
		},
		{
			name: 'Update Menu',
			value: 'updateMenu',
			action: 'Update space menu',
			description: "Replace the items of a space's top menu. Returns the menu as saved.",
			routing: operationRouting({
				method: 'POST',
				path: '/spaces/{spaceSlug}/primary-menu',
				rootProperty: 'menu_items',
				preSend: [jsonToBody('menuItems', 'menu_items')],
			}),
		},
		{
			name: 'Update by ID',
			value: 'updateById',
			action: 'Update space by ID',
			description:
				"Change a space's name, description, privacy or group, chosen by its numeric ID. Returns FluentCommunity's message and the space's address.",
			routing: operationRouting({ method: 'PUT', path: '/spaces/{spaceId}/by-id' }),
		},
	],
	default: 'get',
};

const bodyText = (
	displayName: string,
	name: string,
	property: string,
	placeholder: string,
	description?: string,
): INodeProperties => ({
	displayName,
	name,
	type: 'string',
	default: '',
	placeholder,
	...(description ? { description } : {}),
	routing: { send: { type: 'body', property } },
});

/** Optional space fields, under `space` (create) or `data` (update). */
function optionalSpaceFields(wrapper: 'space' | 'data', includeCore: boolean): INodeProperties[] {
	return [
		{
			...bodyText(
				'Description',
				'description',
				`${wrapper}.description`,
				'e.g. News about the product',
				'A short description shown on the space page',
			),
			typeOptions: { rows: 3 },
		},
		...(includeCore
			? [
					{
						displayName: 'Privacy',
						name: 'privacy',
						description: 'Who can find the space and see its posts',
						type: 'options' as const,
						options: SPACE_PRIVACY_OPTIONS,
						default: 'public',
						routing: { send: { type: 'body' as const, property: `${wrapper}.privacy` } },
					},
				]
			: []),
		bodyText(
			'Slug',
			'slug',
			`${wrapper}.slug`,
			'e.g. product-updates',
			'The address part of the space. Defaults to one made from the title. Must be unique.',
		),
		{
			displayName: 'Space Group ID',
			name: 'parentId',
			type: 'number',
			default: 0,
			typeOptions: { minValue: 0 },
			description: 'The ID of the space group to put the space in. 0 means no group.',
			routing: { send: { type: 'body', property: `${wrapper}.parent_id` } },
		},
		...(includeCore
			? [
					bodyText(
						'Title',
						'title',
						`${wrapper}.title`,
						'e.g. Product Updates',
						"The space's name, shown in the sidebar",
					),
				]
			: []),
	];
}

export const spaceFields: INodeProperties[] = [
	{
		...spaceLocator,
		displayOptions: {
			show: show([
				'delete',
				'get',
				'getEmailPreferences',
				'getLockScreen',
				'getMenu',
				'getMetaSettings',
				'join',
				'leave',
				'markSeen',
				'update',
				'updateEmailPreferences',
				'updateLinks',
				'updateMenu',
			]),
		},
	},
	{ ...spaceIdLocator, description: 'The space, by its numeric ID', displayOptions: { show: show(['deleteById', 'updateById']) } },
	{
		displayName: 'New Posts',
		name: 'newPosts',
		type: 'options',
		options: [
			{ name: 'All New Posts', value: 'all', description: 'Email about every new post in the space' },
			{ name: 'Admin Posts Only', value: 'admin', description: 'Email only about posts by space admins' },
			{ name: 'None', value: 'none', description: 'No emails about new posts' },
		],
		default: 'all',
		description: 'Which new posts in the space the connected user gets an email about',
		displayOptions: { show: show(['updateEmailPreferences']) },
		routing: { send: { type: 'body', property: 'new_posts' } },
	},
	{
		displayName: 'Additional Fields',
		name: 'emailFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['updateEmailPreferences']) },
		options: [
			{
				displayName: 'Announcements',
				name: 'announcements',
				type: 'boolean',
				default: true,
				description:
					'Whether to keep announcement emails from this space. Applies only to a member who turned announcement emails off.',
				routing: { send: { type: 'body', property: 'announcements' } },
			},
		],
	},
	{
		displayName: 'Links (JSON)',
		name: 'links',
		type: 'json',
		default: '[\n  {\n    "title": "Docs",\n    "permalink": "https://example.com/docs",\n    "enabled": "yes",\n    "new_tab": "yes"\n  }\n]',
		required: true,
		description:
			"The full list of links. Each has a title and permalink, and optionally enabled and new_tab ('yes' or 'no') and an emoji. Links left out are removed.",
		displayOptions: { show: show(['updateLinks']) },
	},
	{
		displayName: 'Menu Items (JSON)',
		name: 'menuItems',
		type: 'json',
		default: '[]',
		required: true,
		description:
			"The full list of menu items, in the shape 'Get Menu' returns them. Run 'Get Menu' first and change its output.",
		displayOptions: { show: show(['updateMenu']) },
	},
	{
		displayName: 'Filters',
		name: 'discoverFilters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: show(['discover']) },
		options: [
			{
				displayName: 'Joined Only',
				name: 'type',
				type: 'boolean',
				default: true,
				description: 'Whether to list only the spaces the connected user joined or asked to join',
				routing: { send: { type: 'query', property: 'type', value: '={{ $value ? "joined" : undefined }}' } },
			},
			{
				displayName: 'Search',
				name: 'search',
				type: 'string',
				default: '',
				placeholder: 'e.g. product',
				description: 'Matches the space name',
				routing: { send: { type: 'query', property: 'search' } },
			},
		],
	},
	{
		...bodyText(
			'Title',
			'title',
			'space.title',
			'e.g. Product Updates',
			"The space's name, shown in the sidebar",
		),
		required: true,
		displayOptions: { show: show(['create']) },
	},
	{
		displayName: 'Privacy',
		name: 'privacy',
		description: 'Who can find the space and see its posts',
		type: 'options',
		options: SPACE_PRIVACY_OPTIONS,
		default: 'public',
		required: true,
		displayOptions: { show: show(['create']) },
		routing: { send: { type: 'body', property: 'space.privacy' } },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['create']) },
		options: optionalSpaceFields('space', false),
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['update', 'updateById']) },
		options: optionalSpaceFields('data', true),
	},
	...getManyFields(show(['discover', 'getAll'])),
	...getManyFields(show(['getAllWithCourses', 'getJoined']), { paginated: false }),
	...outputFields(
		show(['create', 'discover', 'get', 'getAll', 'getAllWithCourses', 'getJoined']),
		'id',
		SPACE_ALL_FIELDS,
	),
];
