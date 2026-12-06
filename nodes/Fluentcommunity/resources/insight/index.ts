import type { INodeProperties } from 'n8n-workflow';
import { operationRouting } from '../../shared/routing';

const show = (operation: string[]) => ({ resource: ['insight'], operation });

const query = (property: string) => ({ send: { type: 'query' as const, property } });

export const insightOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['insight'] } },
	options: [
		{
			name: 'Export Card',
			value: 'exportCard',
			action: 'Export insight card',
			description:
				"Export an Insights card's data as CSV text, with a file name. Only cards that offer export can be exported.",
			routing: operationRouting({ method: 'GET', path: '/insights/cards/{card}/export' }),
		},
		{
			name: 'Get Card',
			value: 'getCard',
			action: 'Get insight card',
			description: "Get one Insights card's figures for a date range, such as new members or active members",
			routing: operationRouting({ method: 'GET', path: '/insights/cards/{card}' }),
		},
		{
			name: 'Get Page',
			value: 'getPage',
			action: 'Get insight page',
			description: 'List the cards on one Insights page, with the key to fetch each',
			routing: operationRouting({ method: 'GET', path: '/insights/pages/{page}' }),
		},
		{
			name: 'Get Pages',
			value: 'getPages',
			action: 'Get insight pages',
			description:
				'List the Insights pages, which ones are locked without Pro, and the courses Insights can filter by',
			routing: operationRouting({ method: 'GET', path: '/insights/pages' }),
		},
	],
	default: 'getPages',
};

export const insightFields: INodeProperties[] = [
	{
		displayName: 'Page Key',
		name: 'page',
		type: 'string',
		default: 'overview',
		required: true,
		placeholder: 'e.g. overview',
		description: "The page's key, from Get Pages",
		displayOptions: { show: show(['getPage']) },
	},
	{
		displayName: 'Card Key',
		name: 'card',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. overview.new_members',
		description: "The card's key, from Get Page",
		displayOptions: { show: show(['exportCard', 'getCard']) },
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: show(['exportCard', 'getCard']) },
		options: [
			{
				displayName: 'Compare',
				name: 'compare',
				type: 'options',
				options: [
					{ name: 'None', value: 'none' },
					{ name: 'Previous Period', value: 'previous' },
				],
				default: 'previous',
				description: 'Whether to add the figures for the period before, on cards that compare',
				routing: query('compare'),
			},
			{
				displayName: 'Course ID',
				name: 'courseId',
				type: 'number',
				default: 0,
				placeholder: 'e.g. 7',
				description: 'Only this course, on cards that filter by course',
				routing: query('course_id'),
			},
			{
				displayName: 'From',
				name: 'from',
				type: 'string',
				default: '',
				placeholder: 'e.g. 2026-11-01',
				description: "Start date (YYYY-MM-DD). With 'To', it replaces 'Range'.",
				routing: query('from'),
			},
			{
				displayName: 'Granularity',
				name: 'granularity',
				type: 'options',
				options: [
					{ name: 'Day', value: 'day' },
					{ name: 'Month', value: 'month' },
					{ name: 'Week', value: 'week' },
				],
				default: 'day',
				description: 'How chart points are grouped. Left out, it follows the range length.',
				routing: query('granularity'),
			},
			{
				displayName: 'Page',
				name: 'page',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 1,
				description: 'The page of rows, on table cards',
				routing: query('page'),
			},
			{
				displayName: 'Per Page',
				name: 'perPage',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 20,
				description: 'Rows per page, on table cards',
				routing: query('per_page'),
			},
			{
				displayName: 'Range',
				name: 'range',
				type: 'options',
				options: [
					{ name: 'Last 7 Days', value: '7d' },
					{ name: 'Last 12 Months', value: '12m' },
					{ name: 'Last 30 Days', value: '30d' },
					{ name: 'Last 90 Days', value: '90d' },
				],
				default: '30d',
				description: 'The period to report on',
				routing: query('range'),
			},
			{
				displayName: 'Sort',
				name: 'sort',
				type: 'string',
				default: '',
				placeholder: 'e.g. posts',
				description: 'The column to sort table cards by',
				routing: query('sort'),
			},
			{
				displayName: 'Space ID',
				name: 'spaceId',
				type: 'number',
				default: 0,
				placeholder: 'e.g. 1',
				description: 'Only this space, on cards that filter by space',
				routing: query('space_id'),
			},
		],
	},
	{
		displayName: 'Skip Cache',
		name: 'fresh',
		type: 'boolean',
		default: false,
		description: 'Whether to recalculate the figures instead of using the cached ones',
		displayOptions: { show: show(['getCard']) },
		routing: { send: { type: 'query', property: 'fresh', value: '={{ $value ? 1 : undefined }}' } },
	},
];
