import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import { courseOperations } from '../nodes/Fluentcommunity/resources/course';
import {
	courseLessonFields,
	courseLessonOperations,
} from '../nodes/Fluentcommunity/resources/courseLesson';
import { courseSectionOperations } from '../nodes/Fluentcommunity/resources/courseSection';
import {
	courseStudentFields,
	courseStudentOperations,
} from '../nodes/Fluentcommunity/resources/courseStudent';
import { spaceOperations } from '../nodes/Fluentcommunity/resources/space';
import { idOrderToIndexes, parameterToBody } from '../nodes/Fluentcommunity/shared/routing';
import { context, rl } from './helpers';

const route = (ops: { options?: unknown }, value: string) => {
	const request = (ops.options as INodePropertyOptions[]).find((o) => o.value === value)!.routing!
		.request!;
	return `${String(request.method)} ${String(request.url)}`;
};

const field = (fields: INodeProperties[], name: string, operation: string) =>
	fields.find(
		(f) =>
			f.name === name &&
			(f.displayOptions?.show?.operation as string[] | undefined)?.includes(operation),
	)!;

describe('course extras', () => {
	it.each([
		['duplicate', 'POST /admin/courses/{courseId}/duplicate'],
		['enroll', 'POST /courses/{courseId}/enroll'],
		['getBySlug', 'GET /courses/{courseSlug}/by-slug'],
		['getCatalog', 'GET /courses'],
		['getComments', 'GET /admin/courses/{courseId}/comments'],
		['getInstructorCandidates', 'GET /admin/courses/{courseId}/instructors/search'],
		['getMetaSettings', 'GET /admin/courses/{courseId}/meta-settings'],
		['getPublished', 'GET /courses/all-courses'],
		['getStudentView', 'GET /courses/{courseId}'],
		['resetMyProgress', 'DELETE /courses/{courseId}/progress'],
		['updateLinks', 'POST /admin/courses/{courseId}/links'],
	])('course %s calls %s', (value, expected) => {
		expect(route(courseOperations, value)).toBe(expected);
	});

	it.each([
		['copy', 'PUT /admin/courses/{courseId}/copy-section'],
		['reorder', 'PATCH /admin/courses/{courseId}/sections/indexes'],
		['reorderLessons', 'PATCH /admin/courses/{courseId}/sections/{sectionId}/indexes'],
		['replace', 'PUT /admin/courses/{courseId}/sections/{sectionId}'],
	])('section %s calls %s', (value, expected) => {
		expect(route(courseSectionOperations, value)).toBe(expected);
	});

	it.each([
		['complete', 'PUT /courses/{courseId}/lessons/{lessonId}/completion'],
		['duplicate', 'POST /admin/courses/{courseId}/lessons/{lessonId}/duplicate'],
		['getBySlug', 'GET /courses/{courseSlug}/lessons/{lessonSlug}/by-slug'],
		['markVideoWatched', 'POST /courses/{courseId}/lessons/{lessonId}/video-watched'],
		['move', 'PUT /admin/courses/{courseId}/move-lesson'],
		['replace', 'PUT /admin/courses/{courseId}/lessons/{lessonId}'],
	])('lesson %s calls %s', (value, expected) => {
		expect(route(courseLessonOperations, value)).toBe(expected);
	});

	it.each([
		['getNonStudents', 'GET /admin/courses/{courseId}/users/search'],
		['schedule', 'POST /admin/courses/{courseId}/students/schedule'],
	])('student %s calls %s', (value, expected) => {
		expect(route(courseStudentOperations, value)).toBe(expected);
	});

	it('lists spaces with courses', () => {
		expect(route(spaceOperations, 'getAllWithCourses')).toBe('GET /admin/all_space_courses');
	});

	it('turns an ID order into indexes', async () => {
		const { ctx } = context({ sectionIds: '12, 10,11' });
		const request = await idOrderToIndexes('sectionIds').call(ctx, { url: '' });
		expect(request.body).toEqual({ indexes: { '12': 0, '10': 1, '11': 2 } });
	});

	it('puts a dotted body property in a nested object', async () => {
		const { ctx } = context({ sectionId: rl('id', '8') });
		const request = await parameterToBody('sectionId', 'lesson.parent_id').call(ctx, {
			url: '',
			body: { lesson: { title: 'Intro' } },
		});
		expect(request.body).toEqual({ lesson: { title: 'Intro', parent_id: '8' } });
	});

	it('nests Replace Lesson fields under lesson', () => {
		for (const name of ['title', 'status', 'message']) {
			const send = field(courseLessonFields, name, 'replace').routing!.send!;
			expect(send.property).toBe(`lesson.${name}`);
		}
	});

	it('sends the schedule start in the format FluentCommunity checks', () => {
		const send = field(courseStudentFields, 'startsAt', 'schedule').routing!.send!;
		expect(send.property).toBe('starts_at');
		expect(String(send.value)).toContain('yyyy-LL-dd HH:mm:ss');
	});
});
