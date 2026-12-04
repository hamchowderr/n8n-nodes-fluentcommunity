import type { INodeProperties } from 'n8n-workflow';
import { COMMENT_SIMPLE_FIELDS, commentLocator, postLocator, COMMENT_ALL_FIELDS } from '../../shared/descriptions';
import { getManyFields, operationRouting, outputFields } from '../../shared/routing';

const show = (operation: string[]) => ({ resource: ['comment'], operation });

const commentText: INodeProperties = {
	displayName: 'Text',
	name: 'comment',
	type: 'string',
	typeOptions: { rows: 3 },
	default: '',
	required: true,
	placeholder: 'e.g. Thanks for sharing, @nathan!',
	description: 'The comment in Markdown. Mention a member with @username.',
	routing: { send: { type: 'body', property: 'comment' } },
};

export const commentOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['comment'] } },
	options: [
		{
			name: 'Create',
			value: 'create',
			action: 'Create comment',
			description: 'Comment on a post, or reply to a comment, as the connected user',
			routing: operationRouting({
				method: 'POST',
				path: '/feeds/{postId}/comments',
				rootProperty: 'comment',
				simplifyFields: COMMENT_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Delete',
			value: 'delete',
			action: 'Delete comment',
			description: 'Permanently remove a comment',
			routing: operationRouting({
				method: 'DELETE',
				path: '/feeds/{postId}/comments/{commentId}',
				deleted: true,
			}),
		},
		{
			name: 'Get',
			value: 'get',
			action: 'Get comment',
			description: 'Retrieve a comment',
			routing: operationRouting({
				method: 'GET',
				path: '/comments/{commentId}',
				rootProperty: 'comment',
				simplifyFields: COMMENT_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many comments',
			description: "List a post's comments and replies, oldest first",
			routing: operationRouting({
				method: 'GET',
				path: '/feeds/{postId}/comments',
				rootProperty: 'comments',
				simplifyFields: COMMENT_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Update',
			value: 'update',
			action: 'Update comment',
			description: "Replace a comment's text",
			routing: operationRouting({
				method: 'POST',
				path: '/feeds/{postId}/comments/{commentId}',
				rootProperty: 'comment',
				simplifyFields: COMMENT_SIMPLE_FIELDS,
			}),
		},
	],
	default: 'get',
};

export const commentFields: INodeProperties[] = [
	{
		...postLocator,
		description: 'The post the comment is on',
		displayOptions: { show: show(['create', 'delete', 'get', 'getAll', 'update']) },
	},
	{ ...commentLocator, displayOptions: { show: show(['delete', 'get', 'update']) } },
	{ ...commentText, displayOptions: { show: show(['create', 'update']) } },
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['create']) },
		options: [
			{
				displayName: 'Reply To Comment ID',
				name: 'parentId',
				type: 'number',
				default: 0,
				placeholder: 'e.g. 512',
				description: 'Post this as a reply to that comment, which must be on the same post',
				routing: { send: { type: 'body', property: 'parent_id' } },
			},
		],
	},
	// The comments route is not paginated: Limit only trims the output.
	...getManyFields(show(['getAll']), { paginated: false }),
	...outputFields(show(['create', 'get', 'getAll', 'update']), 'id', COMMENT_ALL_FIELDS),
];
