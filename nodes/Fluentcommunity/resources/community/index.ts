import type { INodeProperties } from 'n8n-workflow';
import {
	customGetManyFields,
	FROM_V1_1,
	jsonToBody,
	operationRouting,
	paginateSearch,
	V1_ONLY,
	versionedCollection,
} from '../../shared/routing';

const show = (operation: string[]) => ({ resource: ['community'], operation });

export const communityOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['community'] } },
	options: [
		{
			name: 'Get App Variables',
			value: 'getAppVars',
			action: 'Get community app variables',
			description:
				'Get the settings the portal app starts with for the connected user: features, permissions, URLs and labels',
			routing: operationRouting({ method: 'GET', path: '/options/app-vars' }),
		},
		{
			name: 'Get Feed Links',
			value: 'getFeedLinks',
			action: 'Get community feed links',
			description:
				'List the custom links shown beside the main feed. Community admins get disabled ones too, unless View Only is on.',
			routing: operationRouting({ method: 'GET', path: '/feeds/links', rootProperty: 'links' }),
		},
		{
			name: 'Get Menu Items',
			value: 'getMenuItems',
			action: 'Get community menu items',
			description: "List the portal's sidebar and profile menu items as the connected user sees them",
			routing: operationRouting({ method: 'GET', path: '/options/menu-items' }),
		},
		{
			name: 'Get Sidebar Menu HTML',
			value: 'getSidebarMenuHtml',
			action: 'Get community sidebar menu HTML',
			description: "Get the portal sidebar's rendered HTML for the connected user",
			routing: operationRouting({ method: 'GET', path: '/options/sidebar-menu-html' }),
		},
		{
			name: 'Get Welcome Banner',
			value: 'getWelcomeBanner',
			action: 'Get community welcome banner',
			description: 'Get the welcome banner shown above the feed to the connected user, if any',
			routing: operationRouting({ method: 'GET', path: '/feeds/welcome-banner' }),
		},
		{
			name: 'Search',
			value: 'search',
			action: 'Search community',
			description:
				"Search posts, comments, people, spaces and courses at once, as the connected user sees them. Returns one item per match, with its type in 'result_type' (version 1 of this node returns the matches grouped by type).",
			routing: operationRouting({ method: 'GET', path: '/search', rootProperty: 'results' }),
			// Version 1.1 adds 'Return All' and 'Limit', paged by paginateSearch
		},
		{
			name: 'Update Feed Links',
			value: 'updateFeedLinks',
			action: 'Update community feed links',
			description:
				'Replace the custom links shown beside the main feed. Needs community admin rights.',
			routing: operationRouting({
				method: 'POST',
				path: '/feeds/links',
				preSend: [jsonToBody('links', 'links')],
			}),
		},
	],
	default: 'search',
};

const searchOptions: INodeProperties[] = [
	{
		displayName: 'Sort',
		name: 'sort',
		type: 'options',
		options: [
			{ name: 'Latest', value: 'latest' },
			{ name: 'Popular', value: 'popular' },
			{ name: 'Relevance', value: 'relevance' },
		],
		default: 'relevance',
		description: 'How to order posts and comments',
		routing: { send: { type: 'query', property: 'sort' } },
	},
	{
		displayName: 'Space Slug',
		name: 'space',
		type: 'string',
		default: '',
		placeholder: 'e.g. product-updates',
		description: 'Only posts and comments in this space',
		routing: { send: { type: 'query', property: 'space' } },
	},
];

export const communityFields: INodeProperties[] = [
	...versionedCollection(
		show(['getFeedLinks']),
		{ displayName: 'Options', name: 'options', placeholder: 'Add Option' },
		[
			{
				displayName: 'View Only',
				name: 'viewOnly',
				type: 'boolean',
				default: false,
				description: 'Whether to return only the enabled links members see, even for an admin',
				displayOptions: { show: show(['getFeedLinks']) },
				routing: { send: { type: 'query', property: 'scope', value: '={{ $value ? "view" : undefined }}' } },
			},
		],
	),
	{
		displayName: 'Links (JSON)',
		name: 'links',
		type: 'json',
		default: '[]',
		required: true,
		description:
			"The full list of links, in the shape Get Feed Links returns. Each has a title and permalink. Links left out are removed.",
		displayOptions: { show: show(['updateFeedLinks']) },
	},
	{
		displayName: 'Query',
		name: 'q',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. onboarding checklist',
		description: 'The words to search for',
		displayOptions: { show: show(['search']) },
		routing: { send: { type: 'query', property: 'q' } },
	},
	{
		displayName: 'Types',
		name: 'types',
		type: 'multiOptions',
		options: [
			{ name: 'Comments', value: 'comments' },
			{ name: 'Courses', value: 'courses' },
			{ name: 'People', value: 'people' },
			{ name: 'Posts', value: 'posts' },
			{ name: 'Spaces', value: 'spaces' },
		],
		default: ['posts', 'people', 'spaces'],
		description: 'What to search',
		displayOptions: { show: show(['search']) },
		routing: { send: { type: 'query', property: 'types' } },
	},
	...customGetManyFields({ ...show(['search']), ...FROM_V1_1 }, paginateSearch),
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: { ...show(['search']), ...V1_ONLY } },
		options: [
			{
				displayName: 'Page',
				name: 'page',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 1,
				description: 'Which page of results for each type',
				routing: { send: { type: 'query', property: 'page' } },
			},
			{
				displayName: 'Per Type',
				name: 'perType',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 6,
				description: 'Max number of results for each type',
				routing: { send: { type: 'query', property: 'per_type' } },
			},
			...searchOptions,
		],
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: { ...show(['search']), ...FROM_V1_1 } },
		options: searchOptions,
	},
];
