import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import { communityOperations } from '../nodes/Fluentcommunity/resources/community';
import { insightOperations } from '../nodes/Fluentcommunity/resources/insight';
import { settingFields, settingOperations } from '../nodes/Fluentcommunity/resources/setting';

const option = (ops: { options?: unknown }, value: string) =>
	(ops.options as INodePropertyOptions[]).find((o) => o.value === value)!;

const route = (ops: { options?: unknown }, value: string) => {
	const request = option(ops, value).routing!.request!;
	return `${String(request.method)} ${String(request.url)}`;
};

describe('settings, insights and community extras', () => {
	it.each([
		['getAuth', 'GET /admin/auth-settings'],
		['getColors', 'GET /settings/color-config'],
		['getCrmTagging', 'GET /settings/crm-tagging-config'],
		['getCustomization', 'GET /settings/customization-settings'],
		['updateCustomization', 'POST /settings/customization-settings'],
		['getEmail', 'GET /admin/email-settings'],
		['updateEmail', 'POST /admin/email-settings'],
		['getEventSettings', 'GET /settings/fluent-event-settings'],
		['updateEventSettings', 'POST /settings/fluent-event-settings'],
		['getFeatures', 'GET /settings/features'],
		['updateFeatures', 'POST /settings/features'],
		['getGeneral', 'GET /admin/general'],
		['updateGeneral', 'POST /admin/general'],
		['getGettingStarted', 'GET /settings/getting-started'],
		['updateGettingStarted', 'POST /settings/getting-started'],
		['getMcp', 'GET /settings/mcp'],
		['updateMcp', 'POST /settings/mcp'],
		['enableMcpHub', 'POST /settings/mcp/enable-hub'],
		['installMcpAdapter', 'POST /settings/mcp/install-adapter'],
		['getMenu', 'GET /settings/menu-settings'],
		['updateMenu', 'POST /settings/menu-settings'],
		['getOnboarding', 'GET /admin/on-boardings'],
		['updateOnboarding', 'POST /admin/on-boardings'],
		['changePortalSlug', 'POST /admin/on-boardings/change-slug'],
		['getOrder', 'GET /settings/reorder'],
		['updateOrder', 'POST /settings/reorder'],
		['getPlayerSettings', 'GET /settings/fluent-player-settings'],
		['updatePlayerSettings', 'POST /settings/fluent-player-settings'],
		['getPrivacy', 'GET /settings/privacy-settings'],
		['updatePrivacy', 'POST /settings/privacy-settings'],
		['getProfileLinks', 'GET /admin/profile-link-providers'],
		['updateProfileLinks', 'POST /admin/profile-link-providers'],
		['getPush', 'GET /admin/push-settings'],
		['updatePush', 'POST /admin/push-settings'],
		['getWelcomeBanner', 'GET /admin/welcome-banner'],
		['updateWelcomeBanner', 'POST /admin/welcome-banner'],
		['installAddOn', 'POST /settings/install_plugin'],
		['uploadSiteIcon', 'POST /admin/site-icon'],
		['removeSiteIcon', 'DELETE /admin/site-icon'],
	])('setting %s calls %s', (value, expected) => {
		expect(route(settingOperations, value)).toBe(expected);
	});

	it.each([
		['exportCard', 'GET /insights/cards/{card}/export'],
		['getCard', 'GET /insights/cards/{card}'],
		['getPage', 'GET /insights/pages/{page}'],
		['getPages', 'GET /insights/pages'],
	])('insight %s calls %s', (value, expected) => {
		expect(route(insightOperations, value)).toBe(expected);
	});

	it.each([
		['getAppVars', 'GET /options/app-vars'],
		['getFeedLinks', 'GET /feeds/links'],
		['getMenuItems', 'GET /options/menu-items'],
		['getSidebarMenuHtml', 'GET /options/sidebar-menu-html'],
		['getWelcomeBanner', 'GET /feeds/welcome-banner'],
		['updateFeedLinks', 'POST /feeds/links'],
	])('community %s calls %s', (value, expected) => {
		expect(route(communityOperations, value)).toBe(expected);
	});

	it('never installs plugins or signs up for the newsletter unless asked', () => {
		const onboarding = settingFields.find((f) => f.name === 'onboardingFields')!;
		const optIns = (onboarding.options as INodeProperties[]).filter((f) => f.type === 'boolean');
		expect(optIns.map((f) => f.name).sort()).toEqual([
			'installFluentcart',
			'installFluentcrm',
			'installFluentsmtp',
			'shareData',
			'subscribeToNewsletter',
		]);
		for (const field of optIns) expect(field.default).toBe(false);
		// Collection fields are sent only when added, so the request leaves them out by default
		expect(onboarding.default).toEqual({});
	});

	it('marks the profile link update as Pro', () => {
		expect(option(settingOperations, 'updateProfileLinks').description).toMatch(
			/^Requires FluentCommunity Pro\./,
		);
	});
});
