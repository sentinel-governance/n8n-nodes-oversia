import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class OversiaApi implements ICredentialType {
	name = 'oversiaApi';

	displayName = 'Oversia API';

	icon: Icon = { light: 'file:oversia.light.svg', dark: 'file:oversia.dark.svg' };

	documentationUrl = 'https://oversia.ai/docs';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			placeholder: 'ovs_live_...',
			description:
				'Create one in Oversia under Settings, API keys. Use a full key for the trigger, or an "ask only" key if this workflow only asks.',
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'hidden',
			default: 'https://oversia.ai',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/v1/me',
		},
	};
}
