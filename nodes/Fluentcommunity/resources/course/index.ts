import type { INodeProperties } from 'n8n-workflow';
import { COURSE_SIMPLE_FIELDS, courseLocator } from '../../shared/descriptions';
import { getManyFields, operationRouting, simplifyField } from '../../shared/routing';

const show = (operation: string[]) => ({ resource: ['course'], operation });

export const courseOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['course'] } },
	options: [
		{
			name: 'Get',
			value: 'get',
			action: 'Get course',
			description: 'Retrieve a course with its student count. Needs course admin rights.',
			routing: operationRouting({
				method: 'GET',
				path: '/admin/courses/{courseId}',
				rootProperty: 'course',
				simplifyFields: COURSE_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many courses',
			description: 'List the courses you manage, newest first',
			routing: operationRouting({
				method: 'GET',
				path: '/admin/courses',
				rootProperty: 'courses.data',
				simplifyFields: COURSE_SIMPLE_FIELDS,
			}),
		},
	],
	default: 'get',
};

export const courseFields: INodeProperties[] = [
	{ ...courseLocator, displayOptions: { show: show(['get']) } },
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
				placeholder: 'e.g. onboarding',
				description: 'Matches the course title, its categories, and its lessons',
				routing: { send: { type: 'query', property: 'search' } },
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				options: [
					{ name: 'Draft', value: 'draft' },
					{ name: 'Published', value: 'published' },
				],
				default: 'published',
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
				type: 'options',
				options: [
					{ name: 'Newest', value: 'latest', description: 'Newest first' },
					{ name: 'Title', value: 'alphabetical', description: 'A to Z' },
				],
				default: 'latest',
				routing: { send: { type: 'query', property: 'sort_by' } },
			},
		],
	},
	simplifyField(show(['get', 'getAll'])),
];
