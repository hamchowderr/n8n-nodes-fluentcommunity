import type { INodeProperties } from 'n8n-workflow';
import { getManyFields, operationRouting, outputFields, versionedCollection } from '../../shared/routing';
import { postLocator } from '../../shared/descriptions';

/** Fields kept by 'Simplified': what happened, about which post, by whom, and the read state. */
const NOTIFICATION_SIMPLE_FIELDS = [
	'id',
	'action',
	'content',
	'feed_id',
	'src_user_id',
	'route',
	'subscriber',
	'created_at',
	'updated_at',
];

/** Every field a notification has (live, nodes-lab, 2026-12-05), for 'Selected Fields'. */
const NOTIFICATION_ALL_FIELDS = [
	'action',
	'content',
	'created_at',
	'feed_id',
	'id',
	'object_id',
	'route',
	'src_object_type',
	'src_user_id',
	'subscriber',
	'title',
	'updated_at',
	'xprofile',
];

const show = (operation: string[]) => ({ resource: ['notification'], operation });

export const notificationOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['notification'] } },
	options: [
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many notifications',
			description: "List the connected user's notifications, most recently updated first",
			routing: operationRouting({
				method: 'GET',
				path: '/notifications',
				rootProperty: 'notifications.data',
				simplifyFields: NOTIFICATION_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Get Unread',
			value: 'getUnread',
			action: 'Get unread notifications',
			description: "List the connected user's 50 newest unread notifications",
			routing: operationRouting({
				method: 'GET',
				path: '/notifications/unread',
				rootProperty: 'notifications',
				simplifyFields: NOTIFICATION_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Mark All as Read',
			value: 'markAllRead',
			action: 'Mark all notifications as read',
			description: "Mark every one of the connected user's notifications as read",
			routing: operationRouting({ method: 'POST', path: '/notifications/mark-all-read' }),
		},
		{
			name: 'Mark Post Notifications as Read',
			value: 'markPostRead',
			action: 'Mark post notifications as read',
			description: "Mark every one of the connected user's notifications about a post as read",
			routing: operationRouting({
				method: 'POST',
				path: '/notifications/mark-read/{postId}/by-feed-id',
			}),
		},
		{
			name: 'Mark Thread as Read',
			value: 'markThreadRead',
			action: 'Mark notification thread as read',
			description:
				"Mark a notification as read, with the connected user's other notifications about the same post",
			routing: operationRouting({
				method: 'POST',
				path: '/notifications/mark-read/{notificationId}',
			}),
		},
		{
			name: 'Mark as Read',
			value: 'markRead',
			action: 'Mark notification as read',
			description:
				"Mark one of the connected user's notifications as read. Others about the same post stay unread.",
			routing: operationRouting({
				method: 'POST',
				path: '/notifications/mark-read/{notificationId}/single',
			}),
		},
	],
	default: 'getAll',
};

export const notificationFields: INodeProperties[] = [
	{
		displayName: 'Notification ID',
		name: 'notificationId',
		description: "The notification's ID, from Get Many",
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. 42',
		displayOptions: { show: show(['markRead', 'markThreadRead']) },
	},
	{ ...postLocator, displayOptions: { show: show(['markPostRead']) } },
	...getManyFields(show(['getAll'])),
	...getManyFields(show(['getUnread']), { paginated: false }),
	...versionedCollection(
		show(['getUnread']),
		{ displayName: 'Filters', name: 'filters', placeholder: 'Add Filter' },
		[
			{
				displayName: 'Type',
				name: 'notificationType',
				description: 'Mentions of the connected user, or activity they follow',
				type: 'options',
				options: [
					{ name: 'All', value: 'all' },
					{ name: 'Following', value: 'following', description: 'Everything except mentions' },
					{ name: 'Mentioned', value: 'mentioned', description: 'Posts and comments that mention the user' },
				],
				default: 'all',
				displayOptions: { show: show(['getUnread']) },
				routing: { send: { type: 'query', property: 'notification_type' } },
			},
		],
	),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: show(['getAll']) },
		options: [
			{
				displayName: 'Read Status',
				name: 'status',
				description: 'Only read or only unread notifications',
				type: 'options',
				options: [
					{ name: 'Read', value: 'read' },
					{ name: 'Unread', value: 'unread' },
				],
				default: 'unread',
				routing: { send: { type: 'query', property: 'status' } },
			},
			{
				displayName: 'Type',
				name: 'notificationType',
				description: 'Mentions of the connected user, or activity they follow',
				type: 'options',
				options: [
					{ name: 'Following', value: 'following', description: 'Everything except mentions' },
					{ name: 'Mentioned', value: 'mentioned', description: 'Posts and comments that mention the user' },
				],
				default: 'mentioned',
				routing: { send: { type: 'query', property: 'notification_type' } },
			},
		],
	},
	...outputFields(show(['getAll', 'getUnread']), 'id', NOTIFICATION_ALL_FIELDS),
];
