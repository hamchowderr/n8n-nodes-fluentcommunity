import type { INodeProperties } from 'n8n-workflow';
import {
	addToBody,
	FROM_V1_1,
	jsonToBody,
	operationRouting,
	V1_ONLY,
	versionedCollection,
} from '../../shared/routing';

const show = (operation: string[]) => ({ resource: ['migration'], operation });

export const migrationOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['migration'] } },
	options: [
		{
			name: 'Get BuddyPress Config',
			value: 'getBuddypressConfig',
			action: 'Get group migration config',
			description:
				'List the BuddyPress or BuddyBoss groups and counts that can move into FluentCommunity, with progress so far. Needs BuddyPress or BuddyBoss active.',
			routing: operationRouting({ method: 'GET', path: '/migrations/buddypress/config' }),
		},
		{
			name: 'Get BuddyPress Status',
			value: 'getBuddypressStatus',
			action: 'Get group migration status',
			description:
				'Run the next batch of a started BuddyPress migration and report its stage. Call it until the stage is done. Needs BuddyPress or BuddyBoss active.',
			routing: operationRouting({ method: 'GET', path: '/migrations/buddypress/status' }),
		},
		{
			name: 'Get LearnDash Courses',
			value: 'getLearndashCourses',
			action: 'Get course migration list',
			description: 'List the LearnDash courses that can move into FluentCommunity. Needs LearnDash active.',
			routing: operationRouting({ method: 'GET', path: '/migrations/learndash/courses' }),
		},
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many migrations',
			description: 'List the migrations this site offers. FluentCommunity only answers while BuddyPress, BuddyBoss or LearnDash is active, and needs WordPress super admin rights.',
			routing: operationRouting({ method: 'GET', path: '/migrations' }),
		},
		{
			name: 'Migrate LearnDash Course',
			value: 'migrateLearndashCourse',
			action: 'Migrate course structure',
			description:
				"Copy a LearnDash course's sections and lessons into a FluentCommunity course. Needs LearnDash active.",
			routing: operationRouting({ method: 'POST', path: '/migrations/learndash/courses/{learndashCourseId}/structure' }),
		},
		{
			name: 'Migrate LearnDash Students',
			value: 'migrateLearndashStudents',
			action: 'Migrate course students',
			description:
				"Enroll the next batch of a migrated LearnDash course's students, with their completed lessons. Call it again from 'next_user_id' until 'done'. Needs LearnDash active.",
			routing: operationRouting({ method: 'POST', path: '/migrations/learndash/courses/{learndashCourseId}/students' }),
		},
		{
			name: 'Start BuddyPress Migration',
			value: 'startBuddypress',
			action: 'Start group migration',
			description:
				'Create spaces from BuddyPress or BuddyBoss groups and start moving members, posts and comments. Follow it with Get BuddyPress Status. Needs BuddyPress or BuddyBoss active.',
			routing: operationRouting({
				method: 'POST',
				path: '/migrations/buddypress/start',
			}),
		},
	],
	default: 'getAll',
};

const GROUP_MENUS_DESCRIPTION =
	'Which sidebar space group each BuddyPress group goes into, as { "BuddyPress group ID": space group ID }. Groups left out get the default group.';
const RESET_DESCRIPTION = 'Whether to forget the progress of an earlier migration and start over';
const resetRouting = {
	send: { type: 'body' as const, property: 'reset_migration', value: '={{ $value ? "yes" : undefined }}' },
};

export const migrationFields: INodeProperties[] = [
	{
		displayName: 'LearnDash Course ID',
		name: 'learndashCourseId',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. 120',
		description: 'The LearnDash course ID, from Get LearnDash Courses',
		displayOptions: { show: show(['migrateLearndashCourse', 'migrateLearndashStudents']) },
	},
	...versionedCollection(
		show(['migrateLearndashStudents']),
		{ displayName: 'Options', name: 'options', placeholder: 'Add Option' },
		[
			{
				displayName: 'After User ID',
				name: 'afterUserId',
				type: 'number',
				default: 0,
				description: "Start after this user. Use 0 first, then the 'next_user_id' of the last call.",
				displayOptions: { show: show(['migrateLearndashStudents']) },
				routing: { send: { type: 'body', property: 'after_user_id' } },
			},
		],
	),
	{
		displayName: 'Group Menus (JSON)',
		name: 'groupMenus',
		type: 'json',
		default: '{}',
		description: GROUP_MENUS_DESCRIPTION,
		displayOptions: { show: { ...show(['startBuddypress']), ...V1_ONLY } },
		routing: { send: { preSend: [jsonToBody('groupMenus', 'config')] } },
	},
	{
		displayName: 'Reset Progress',
		name: 'resetMigration',
		type: 'boolean',
		default: false,
		description: RESET_DESCRIPTION,
		displayOptions: { show: { ...show(['startBuddypress']), ...V1_ONLY } },
		routing: resetRouting,
	},
	{
		displayName: 'Delete Current Data',
		name: 'deleteCurrentData',
		type: 'boolean',
		default: false,
		description:
			'Whether to permanently delete all existing FluentCommunity spaces, posts and members first. Needs WordPress super admin rights.',
		displayOptions: { show: { ...show(['startBuddypress']), ...V1_ONLY } },
		routing: { send: { type: 'body', property: 'delete_current_data', value: '={{ $value ? "yes" : undefined }}' } },
	},
	{
		displayName: 'Confirmation',
		name: 'deleteConfirmation',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. DELETE',
		description: "Type DELETE to confirm 'Delete Current Data'",
		displayOptions: { show: { ...show(['startBuddypress']), ...V1_ONLY, deleteCurrentData: [true] } },
		routing: { send: { type: 'body', property: 'delete_current_data_confirmation' } },
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: { ...show(['startBuddypress']), ...FROM_V1_1 } },
		options: [
			{
				displayName: 'Delete Current Data',
				name: 'deleteConfirmation',
				type: 'string',
				default: '',
				placeholder: 'e.g. DELETE',
				description:
					'Type DELETE to permanently delete all existing FluentCommunity spaces, posts and members first. Needs WordPress super admin rights.',
				routing: {
					send: {
						type: 'body',
						property: 'delete_current_data_confirmation',
						preSend: [addToBody({ delete_current_data: 'yes' })],
					},
				},
			},
			{
				displayName: 'Group Menus (JSON)',
				name: 'groupMenus',
				type: 'json',
				default: '{}',
				description: GROUP_MENUS_DESCRIPTION,
				routing: { send: { preSend: [jsonToBody('options.groupMenus', 'config')] } },
			},
			{
				displayName: 'Reset Progress',
				name: 'resetMigration',
				type: 'boolean',
				default: false,
				description: RESET_DESCRIPTION,
				routing: resetRouting,
			},
		],
	},
];
