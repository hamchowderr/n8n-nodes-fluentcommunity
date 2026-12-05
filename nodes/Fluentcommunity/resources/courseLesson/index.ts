import type { INodeProperties } from 'n8n-workflow';
import {
	COURSE_CONTENT_ALL_FIELDS,
	courseLocator,
	LESSON_SIMPLE_FIELDS,
	lessonLocator,
	sectionLocator,
} from '../../shared/descriptions';
import {
	getManyFields,
	operationRouting,
	outputFields,
	parameterToBody,
} from '../../shared/routing';

const show = (operation: string[]) => ({ resource: ['courseLesson'], operation });

const body = (property: string) => ({ send: { type: 'body' as const, property } });

export const courseLessonOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['courseLesson'] } },
	options: [
		{
			name: 'Create',
			value: 'create',
			action: 'Create course lesson',
			description: 'Add a draft lesson at the end of a section. Use Update to add its content.',
			routing: operationRouting({
				method: 'POST',
				path: '/admin/courses/{courseId}/lessons',
				rootProperty: 'lesson',
				simplifyFields: LESSON_SIMPLE_FIELDS,
				preSend: [parameterToBody('sectionId', 'section_id')],
			}),
		},
		{
			name: 'Delete',
			value: 'delete',
			action: 'Delete course lesson',
			description: 'Permanently remove a lesson',
			routing: operationRouting({
				method: 'DELETE',
				path: '/admin/courses/{courseId}/lessons/{lessonId}',
				deleted: true,
			}),
		},
		{
			name: 'Get',
			value: 'get',
			action: 'Get course lesson',
			description: 'Retrieve a lesson with its content',
			routing: operationRouting({
				method: 'GET',
				path: '/admin/courses/{courseId}/lessons/{lessonId}',
				rootProperty: 'lesson',
				simplifyFields: LESSON_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many course lessons',
			description: "List a course's lessons in course order",
			routing: operationRouting({
				method: 'GET',
				path: '/admin/courses/{courseId}/lessons',
				rootProperty: 'lessons',
				simplifyFields: LESSON_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Update',
			value: 'update',
			action: 'Update course lesson',
			description:
				"Change a lesson's title, content, slug or status. Fields left out stay as they are.",
			routing: operationRouting({
				method: 'PATCH',
				path: '/admin/courses/{courseId}/lessons/{lessonId}',
				rootProperty: 'lesson',
				simplifyFields: LESSON_SIMPLE_FIELDS,
			}),
		},
	],
	default: 'getAll',
};

export const courseLessonFields: INodeProperties[] = [
	{
		...courseLocator,
		displayOptions: { show: show(['create', 'delete', 'get', 'getAll', 'update']) },
	},
	{
		...sectionLocator,
		description: 'The section the lesson goes in',
		displayOptions: { show: show(['create']) },
	},
	{ ...lessonLocator, displayOptions: { show: show(['delete', 'get', 'update']) } },
	{
		displayName: 'Title',
		name: 'title',
		description: "The lesson's name",
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. Welcome',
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
				displayName: 'Content',
				name: 'message',
				description: 'The lesson body in HTML. An empty value clears it.',
				type: 'string',
				typeOptions: { rows: 5 },
				default: '',
				placeholder: 'e.g. <p>Welcome to the course.</p>',
				routing: body('message'),
			},
			{
				displayName: 'Slug',
				name: 'slug',
				description: "The address part of the lesson's URL. A taken slug gets a number added.",
				type: 'string',
				default: '',
				placeholder: 'e.g. welcome',
				routing: body('slug'),
			},
			{
				displayName: 'Status',
				name: 'status',
				description: 'Whether students see the lesson',
				type: 'options',
				options: [
					{ name: 'Archived', value: 'archived' },
					{ name: 'Draft', value: 'draft' },
					{ name: 'Published', value: 'published' },
				],
				default: 'published',
				routing: body('status'),
			},
			{
				displayName: 'Title',
				name: 'title',
				description: "The lesson's name",
				type: 'string',
				default: '',
				placeholder: 'e.g. Welcome',
				routing: body('title'),
			},
		],
	},
	...getManyFields(show(['getAll']), { paginated: false }),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: show(['getAll']) },
		options: [
			{
				displayName: 'Section ID',
				name: 'topicId',
				description: 'Only the lessons in this section',
				type: 'number',
				default: 0,
				placeholder: 'e.g. 8',
				routing: { send: { type: 'query', property: 'topic_id' } },
			},
		],
	},
	...outputFields(show(['create', 'get', 'getAll', 'update']), 'id', COURSE_CONTENT_ALL_FIELDS),
];
