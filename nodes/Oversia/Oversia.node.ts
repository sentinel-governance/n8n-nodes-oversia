import type {
	IDataObject,
	IExecuteFunctions,
	JsonObject,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, sleep } from 'n8n-workflow';
import { oversiaRequest } from './shared';

export class Oversia implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Oversia',
		name: 'oversia',
		icon: { light: 'file:oversia.light.svg', dark: 'file:oversia.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] === "ask" ? "Ask before acting" : "Get an ask"}}',
		description:
			'Ask a person on their phone before your workflow or AI agent spends or signs. Oversia only asks when it looks unusual.',
		defaults: { name: 'Oversia' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'oversiaApi', required: true }],
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Ask Before Acting',
						value: 'ask',
						action: 'Ask before acting',
						description:
							'Check an action with Oversia first. The answer is go_ahead inside your rules, or wait while the person is asked.',
					},
					{
						name: 'Get an Ask',
						value: 'get',
						action: 'Get an ask',
						description: 'See whether the person has said yes or no yet',
					},
				],
				default: 'ask',
			},
			// ---- Ask ----
			{
				displayName: 'What Is About to Happen',
				name: 'what',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'e.g. Pay invoice INV-204',
				description: 'In a few words. The person sees this on their phone.',
				displayOptions: { show: { operation: ['ask'] } },
			},
			{
				displayName: 'Amount',
				name: 'amount',
				type: 'number',
				default: 0,
				required: true,
				typeOptions: { minValue: 0, numberPrecision: 2 },
				description: 'What it costs now. Use 0 if nothing.',
				displayOptions: { show: { operation: ['ask'] } },
			},
			{
				displayName: 'Kind',
				name: 'kind',
				type: 'options',
				options: [
					{ name: 'Loan, Finance or Pay Later', value: 'credit' },
					{ name: 'Message or Post', value: 'message' },
					{ name: 'Other', value: 'other' },
					{ name: 'Payment', value: 'payment' },
					{ name: 'Purchase or Booking', value: 'purchase' },
					{ name: 'Subscription or Renewal', value: 'renewing' },
				],
				default: 'purchase',
				required: true,
				displayOptions: { show: { operation: ['ask'] } },
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: { show: { operation: ['ask'] } },
				options: [
					{
						displayName: 'AI System',
						name: 'system',
						type: 'string',
						default: 'n8n',
						description: "Which AI system's limits apply in Oversia. Defaults to \"n8n\".",
					},
					{
						displayName: 'Currency',
						name: 'currency',
						type: 'string',
						default: '',
						placeholder: 'EUR',
						description: 'Three letters. Leave blank for your usual currency.',
					},
					{
						displayName: 'Total to Pay Back',
						name: 'total_repayable',
						type: 'number',
						default: 0,
						description: 'Loans and pay later only',
					},
					{
						displayName: 'Wait for the Answer (Minutes)',
						name: 'waitMinutes',
						type: 'number',
						default: 0,
						typeOptions: { minValue: 0, maxValue: 15 },
						description:
							'If the person is asked, keep checking for up to this many minutes and return their answer. 0 returns straight away; use the Oversia Trigger for longer waits.',
					},
					{
						displayName: 'Who Gets It',
						name: 'merchant',
						type: 'string',
						default: '',
						description: 'The shop, supplier or service',
					},
				],
			},
			// ---- Get ----
			{
				displayName: 'Ask ID',
				name: 'askId',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'dec_...',
				description: 'The ID returned by "Ask Before Acting"',
				displayOptions: { show: { operation: ['get'] } },
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const out: INodeExecutionData[] = [];
		for (let i = 0; i < items.length; i++) {
			try {
				const operation = this.getNodeParameter('operation', i) as string;
				let result: IDataObject;
				if (operation === 'ask') {
					const what = (this.getNodeParameter('what', i) as string).trim();
					const extra = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
					const body: IDataObject = {
						what,
						description: what,
						amount: this.getNodeParameter('amount', i, 0) as number,
						kind: this.getNodeParameter('kind', i, 'purchase') as string,
						merchant: (extra.merchant as string) || 'Not given',
						system: (extra.system as string) || 'n8n',
					};
					if (extra.currency) body.currency = String(extra.currency).toUpperCase();
					if (extra.total_repayable) body.total_repayable = extra.total_repayable;
					result = await oversiaRequest.call(this, 'POST', '/v1/asks', body);
					const waitMinutes = Number(extra.waitMinutes ?? 0);
					if (result.answer === 'wait' && waitMinutes > 0 && result.id) {
						const until = Date.now() + waitMinutes * 60_000;
						while (result.answer === 'wait' && Date.now() < until) {
							await sleep(5000);
							result = await oversiaRequest.call(this, 'GET', `/v1/asks/${encodeURIComponent(String(result.id))}`);
						}
					}
				} else {
					const id = (this.getNodeParameter('askId', i) as string).trim();
					result = await oversiaRequest.call(this, 'GET', `/v1/asks/${encodeURIComponent(id)}`);
				}
				out.push({ json: result, pairedItem: { item: i } });
			} catch (error) {
				if (this.continueOnFail()) {
					out.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				throw new NodeApiError(this.getNode(), error as JsonObject, {
					itemIndex: i,
					message: (error as Error).message,
				});
			}
		}
		return [out];
	}
}
