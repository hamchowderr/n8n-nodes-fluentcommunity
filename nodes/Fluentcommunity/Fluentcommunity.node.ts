import { NodeConnectionTypes, type INodeType, type INodeTypeDescription } from 'n8n-workflow';
import { listSearch, loadOptions } from './listSearch';
import { activityFields, activityOperations } from './resources/activity';
import { commentFields, commentOperations } from './resources/comment';
import { communityFields, communityOperations } from './resources/community';
import { courseFields, courseOperations } from './resources/course';
import { courseLessonFields, courseLessonOperations } from './resources/courseLesson';
import { courseSectionFields, courseSectionOperations } from './resources/courseSection';
import { courseStudentFields, courseStudentOperations } from './resources/courseStudent';
import { insightFields, insightOperations } from './resources/insight';
import { mediaFields, mediaOperations } from './resources/media';
import { memberFields, memberOperations } from './resources/member';
import { migrationFields, migrationOperations } from './resources/migration';
import { notificationFields, notificationOperations } from './resources/notification';
import { postFields, postOperations } from './resources/post';
import { settingFields, settingOperations } from './resources/setting';
import { spaceFields, spaceOperations } from './resources/space';
import { spaceGroupFields, spaceGroupOperations } from './resources/spaceGroup';
import { spaceMemberFields, spaceMemberOperations } from './resources/spaceMember';

export class Fluentcommunity implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'FluentCommunity',
		name: 'fluentcommunity',
		icon: {
			light: 'file:../../icons/fluentcommunity.svg',
			dark: 'file:../../icons/fluentcommunity.dark.svg',
		},
		group: ['transform'],
		version: [1, 1.1],
		defaultVersion: 1.1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Manage spaces, members, posts, comments, reactions, notifications and courses with their sections and lessons in FluentCommunity',
		defaults: {
			name: 'FluentCommunity',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'fluentcommunityApi', required: true }],
		requestDefaults: {
			// The credential turns these relative paths into the site's REST URL.
			ignoreHttpStatusErrors: true,
			returnFullResponse: true,
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Activity', value: 'activity' },
					{ name: 'Comment', value: 'comment' },
					{ name: 'Community', value: 'community' },
					{ name: 'Course', value: 'course' },
					{ name: 'Course Lesson', value: 'courseLesson' },
					{ name: 'Course Section', value: 'courseSection' },
					{ name: 'Course Student', value: 'courseStudent' },
					{ name: 'Insight', value: 'insight' },
					{ name: 'Media', value: 'media' },
					{ name: 'Member', value: 'member' },
					{ name: 'Migration', value: 'migration' },
					{ name: 'Notification', value: 'notification' },
					{ name: 'Post', value: 'post' },
					{ name: 'Setting', value: 'setting' },
					{ name: 'Space', value: 'space' },
					{ name: 'Space Group', value: 'spaceGroup' },
					{ name: 'Space Member', value: 'spaceMember' },
				],
				default: 'space',
			},
			activityOperations,
			...activityFields,
			commentOperations,
			...commentFields,
			communityOperations,
			...communityFields,
			courseOperations,
			...courseFields,
			courseLessonOperations,
			...courseLessonFields,
			courseSectionOperations,
			...courseSectionFields,
			courseStudentOperations,
			...courseStudentFields,
			insightOperations,
			...insightFields,
			mediaOperations,
			...mediaFields,
			memberOperations,
			...memberFields,
			migrationOperations,
			...migrationFields,
			notificationOperations,
			...notificationFields,
			postOperations,
			...postFields,
			settingOperations,
			...settingFields,
			spaceOperations,
			...spaceFields,
			spaceGroupOperations,
			...spaceGroupFields,
			spaceMemberOperations,
			...spaceMemberFields,
		],
	};

	methods = { listSearch, loadOptions };
}
