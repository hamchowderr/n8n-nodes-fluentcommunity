import type { INodeProperties } from 'n8n-workflow';
import { operationRouting } from '../../shared/routing';

const show = (operation: string[]) => ({ resource: ['community'], operation });

export const communityOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['community'] } },
	options: [
		{
			name: 'Search',
			value: 'search',
			action: 'Search community',
			description:
				'Search posts, comments, people, spaces and courses at once, as the connected user sees them. Returns the matches grouped by type.',
			routing: operationRouting({ method: 'GET', path: '/search', rootProperty: 'results' }),
		},
	],
	default: 'search',
};

export const communityFields: INodeProperties[] = [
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
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: show(['search']) },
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
		],
	},
];
