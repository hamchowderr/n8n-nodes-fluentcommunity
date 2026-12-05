import type { INodeProperties } from 'n8n-workflow';
import {
	COURSE_CONTENT_ALL_FIELDS,
	courseLocator,
	SECTION_SIMPLE_FIELDS,
	sectionLocator,
} from '../../shared/descriptions';
import { getManyFields, operationRouting, outputFields } from '../../shared/routing';

const show = (operation: string[]) => ({ resource: ['courseSection'], operation });

const body = (property: string) => ({ send: { type: 'body' as const, property } });

const STATUS_OPTIONS = [
	{ name: 'Archived', value: 'archived' },
	{ name: 'Draft', value: 'draft' },
	{ name: 'Published', value: 'published' },
];

export const courseSectionOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['courseSection'] } },
	options: [
		{
			name: 'Create',
			value: 'create',
			action: 'Create course section',
			description: 'Add a published section at the end of a course',
			routing: operationRouting({
				method: 'POST',
				path: '/admin/courses/{courseId}/sections',
				rootProperty: 'section',
				simplifyFields: SECTION_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Delete',
			value: 'delete',
			action: 'Delete course section',
			description: 'Permanently remove a section and every lesson in it',
			routing: operationRouting({
				method: 'DELETE',
				path: '/admin/courses/{courseId}/sections/{sectionId}',
				deleted: true,
			}),
		},
		{
			name: 'Get',
			value: 'get',
			action: 'Get course section',
			description: 'Retrieve a section with its lessons',
			routing: operationRouting({
				method: 'GET',
				path: '/admin/courses/{courseId}/sections/{sectionId}',
				rootProperty: 'topic',
				simplifyFields: SECTION_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many course sections',
			description: "List a course's sections in course order, each with its lessons",
			routing: operationRouting({
				method: 'GET',
				path: '/admin/courses/{courseId}/sections',
				rootProperty: 'sections',
				simplifyFields: SECTION_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Update',
			value: 'update',
			action: 'Update course section',
			description: "Change a section's title or status. Fields left out stay as they are.",
			routing: operationRouting({
				method: 'PATCH',
				path: '/admin/courses/{courseId}/sections/{sectionId}',
				rootProperty: 'topic',
				simplifyFields: SECTION_SIMPLE_FIELDS,
			}),
		},
	],
	default: 'getAll',
};

export const courseSectionFields: INodeProperties[] = [
	{
		...courseLocator,
		displayOptions: { show: show(['create', 'delete', 'get', 'getAll', 'update']) },
	},
	{ ...sectionLocator, displayOptions: { show: show(['delete', 'get', 'update']) } },
	{
		displayName: 'Title',
		name: 'title',
		description: "The section's name",
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. Getting Started',
		displayOptions: { show: show(['create']) },
		routing: body('title'),
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['update']) },
		options: [
			{
				displayName: 'Status',
				name: 'status',
				description: 'Whether students see the section',
				type: 'options',
				options: STATUS_OPTIONS,
				default: 'published',
				routing: body('status'),
			},
			{
				displayName: 'Title',
				name: 'title',
				description: "The section's name",
				type: 'string',
				default: '',
				placeholder: 'e.g. Getting Started',
				routing: body('title'),
			},
		],
	},
	...getManyFields(show(['getAll']), { paginated: false }),
	...outputFields(
		show(['create', 'get', 'getAll', 'update']),
		'id',
		[...COURSE_CONTENT_ALL_FIELDS, 'lessons'].sort(),
	),
];
