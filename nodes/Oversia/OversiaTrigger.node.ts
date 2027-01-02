import type {
	IDataObject,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	IPollFunctions,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';
import { oversiaRequest } from './shared';

export class OversiaTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Oversia Trigger',
		name: 'oversiaTrigger',
		icon: { light: 'file:oversia.light.svg', dark: 'file:oversia.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["event"] === "answered" ? "Ask answered" : "Ask waiting"}}',
		description: 'Starts the workflow when an ask is waiting for a person, or when they say yes or no',
		defaults: { name: 'Oversia Trigger' },
		polling: true,
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'oversiaApi', required: true }],
		properties: [
			{
				displayName: 'Event',
				name: 'event',
				type: 'options',
				options: [
					{
						name: 'Ask Answered',
						value: 'answered',
						description: 'The person said yes or no, or nobody answered in time. Go on only when "answered_by" is "yes".',
					},
					{
						name: 'Ask Waiting',
						value: 'waiting',
						description: 'An action is held and waiting for the person',
					},
				],
				default: 'answered',
			},
		],
	};

	async poll(this: IPollFunctions): Promise<INodeExecutionData[][] | null> {
		const event = this.getNodeParameter('event') as string;
		const state = this.getWorkflowStaticData('node') as { seen?: string[] };
		const res = await oversiaRequest.call(this, 'GET', '/v1/asks', undefined, { status: event, limit: 50 });
		const list = (Array.isArray(res) ? res : ((res.data ?? res.asks ?? []) as IDataObject[])) as IDataObject[];
		// Manual test: show the newest one so the user can map fields.
		if (this.getMode() === 'manual') return list.length ? [this.helpers.returnJsonArray([list[0]])] : null;
		const seen = new Set(state.seen ?? []);
		const first = state.seen === undefined;
		const fresh = list.filter((a) => a.id && !seen.has(String(a.id)));
		state.seen = list.map((a) => String(a.id)).slice(0, 200);
		// First run after activation only remembers what is already there.
		if (first || !fresh.length) return null;
		return [this.helpers.returnJsonArray(fresh.reverse())];
	}
}
