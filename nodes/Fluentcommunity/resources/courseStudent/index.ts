import type { INodeProperties } from 'n8n-workflow';
import { SORT_DIRECTION_OPTIONS, courseLocator, userLocator } from '../../shared/descriptions';
import {
	getManyFields,
	operationRouting,
	parameterToBody,
	outputFields,
} from '../../shared/routing';

/** Fields kept by 'Simplify' for students: the profile fields and course progress (a percentage). */
const STUDENT_SIMPLE_FIELDS = [
	'user_id',
	'username',
	'display_name',
	'status',
	'avatar',
	'last_activity',
	'created_at',
	'permalink',
	'progress',
];

/** Every field a student row has (live, 2026-12-04), for 'Selected Fields'. */
const STUDENT_ALL_FIELDS = [
	'avatar',
	'badge',
	'created_at',
	'display_name',
	'is_verified',
	'last_activity',
	'meta',
	'permalink',
	'progress',
	'short_description',
	'space_pivot',
	'status',
	'total_points',
	'user_id',
	'username',
];

const show = (operation: string[]) => ({ resource: ['courseStudent'], operation });

export const courseStudentOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['courseStudent'] } },
	options: [
		{
			name: 'Add',
			value: 'add',
			action: 'Add course student',
			description: 'Enroll a user in a course. Needs course admin rights.',
			routing: operationRouting({
				method: 'POST',
				path: '/admin/courses/{courseId}/students',
				preSend: [parameterToBody('userId', 'user_id')],
			}),
		},
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many course students',
			description: "List a course's students with their progress",
			routing: operationRouting({
				method: 'GET',
				path: '/admin/courses/{courseId}/students',
				rootProperty: 'students.data',
				simplifyFields: STUDENT_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Remove',
			value: 'remove',
			action: 'Remove course student',
			description: 'Unenroll a student from a course',
			routing: operationRouting({
				method: 'DELETE',
				path: '/admin/courses/{courseId}/students/{userId}',
			}),
		},
		{
			name: 'Reset Progress',
			value: 'resetProgress',
			action: 'Reset course student progress',
			description: "Clear a student's completed lessons so they start the course again",
			routing: operationRouting({
				method: 'DELETE',
				path: '/admin/courses/{courseId}/students/{userId}/progress',
			}),
		},
	],
	default: 'add',
};

export const courseStudentFields: INodeProperties[] = [
	{
		...courseLocator,
		displayOptions: { show: show(['add', 'getAll', 'remove', 'resetProgress']) },
	},
	{ ...userLocator, displayOptions: { show: show(['add', 'remove', 'resetProgress']) } },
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
				description: 'The field to sort students by',
				type: 'options',
				options: [
					{ name: 'Display Name', value: 'display_name' },
					{ name: 'Enrolled', value: 'created_at' },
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
	...outputFields(show(['getAll']), 'user_id', STUDENT_ALL_FIELDS),
];
