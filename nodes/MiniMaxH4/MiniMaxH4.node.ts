import {
  IDataObject,
  IExecuteFunctions,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
  NodeOperationError,
} from 'n8n-workflow';

import { getTaskResult, pollForResult, submitTask } from '../../utils/MuapiClient';

type Workflow = 'textToVideo' | 'imageToVideo' | 'referenceToVideo';

interface EndpointDefinition {
  value: string;
  name: string;
  workflow: Workflow;
}

// Only the live MiniMax H3 endpoints. There is no MiniMax H4 endpoint on Muapi.
const ENDPOINTS: EndpointDefinition[] = [
  { value: 'minimax-h3-text-to-video', name: 'MiniMax H3 — Text to Video', workflow: 'textToVideo' },
  { value: 'minimax-h3-image-to-video', name: 'MiniMax H3 — Image to Video', workflow: 'imageToVideo' },
  { value: 'minimax-h3-reference-to-video', name: 'MiniMax H3 — Reference to Video', workflow: 'referenceToVideo' },
];

const ASPECT_RATIOS = ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'];

const parseUrls = (value: unknown): string[] =>
  String(value ?? '')
    .split(/[\n,]/)
    .map((url) => url.trim())
    .filter(Boolean);

const GEN_OPS = ['submitAndPoll', 'submit'];
const withAspect = ENDPOINTS.filter(({ workflow }) => workflow !== 'imageToVideo').map(({ value }) => value);

function buildPayload(ctx: IExecuteFunctions, itemIndex: number, definition: EndpointDefinition): Record<string, unknown> {
  const get = (name: string) => ctx.getNodeParameter(name, itemIndex);
  const prompt = String(get('prompt') ?? '').trim();
  if (!prompt) {
    throw new NodeOperationError(ctx.getNode(), `A prompt is required for ${definition.name}.`, { itemIndex });
  }
  const duration = Number(get('duration'));
  if (!Number.isInteger(duration) || duration < 5 || duration > 15) {
    throw new NodeOperationError(ctx.getNode(), 'Duration must be a whole number between 5 and 15 seconds.', { itemIndex });
  }

  const payload: Record<string, unknown> = {
    prompt,
    resolution: String(get('resolution')),
    duration,
  };
  if (definition.workflow !== 'imageToVideo') payload.aspect_ratio = get('aspectRatio');

  if (definition.workflow === 'imageToVideo') {
    const image = String(get('imageUrl') ?? '').trim();
    if (!image) {
      throw new NodeOperationError(ctx.getNode(), `An image URL is required for ${definition.name}.`, { itemIndex });
    }
    payload.image_url = image;
  }

  if (definition.workflow === 'referenceToVideo') {
    const images = parseUrls(get('referenceImages'));
    const videos = parseUrls(get('referenceVideos'));
    const audios = parseUrls(get('referenceAudios'));
    if (!images.length && !videos.length) {
      throw new NodeOperationError(ctx.getNode(), 'Add at least one reference image or reference video URL.', { itemIndex });
    }
    payload.reference_images = images;
    payload.reference_videos = videos;
    payload.reference_audios = audios;
  }
  return payload;
}

export class MiniMaxH4 implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'MiniMax Video (H3 live, H4-ready)',
    name: 'miniMaxH4',
    icon: 'file:muapi-logo.svg',
    group: ['transform'],
    version: 1,
    subtitle: '={{$parameter["endpoint"] || $parameter["operation"]}}',
    description: 'Generate video with the live MiniMax H3 endpoints on Muapi (MiniMax H4 is not announced)',
    defaults: { name: 'MiniMax Video' },
    inputs: ['main'],
    outputs: ['main'],
    credentials: [{ name: 'miniMaxH4Api', required: true }],
    properties: [
      {
        displayName: 'Resource',
        name: 'resource',
        type: 'options',
        noDataExpression: true,
        options: [{ name: 'Video', value: 'video' }],
        default: 'video',
      },
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        options: [
          { name: 'Submit and Poll', value: 'submitAndPoll', description: 'Create a video task and wait for its result' },
          { name: 'Submit Task', value: 'submit', description: 'Create a task and return its request ID' },
          { name: 'Get Result', value: 'getResult', description: 'Check a task once' },
        ],
        default: 'submitAndPoll',
      },
      {
        displayName: 'Endpoint',
        name: 'endpoint',
        type: 'options',
        options: ENDPOINTS.map(({ value, name }) => ({ value, name })),
        default: 'minimax-h3-text-to-video',
        required: true,
        displayOptions: { show: { operation: GEN_OPS } },
      },
      {
        displayName: 'Prompt',
        name: 'prompt',
        type: 'string',
        typeOptions: { rows: 4 },
        default: '',
        required: true,
        displayOptions: { show: { operation: GEN_OPS } },
      },
      {
        displayName: 'Image URL',
        name: 'imageUrl',
        type: 'string',
        default: '',
        required: true,
        displayOptions: { show: { operation: GEN_OPS, endpoint: ['minimax-h3-image-to-video'] } },
      },
      {
        displayName: 'Reference Image URLs',
        name: 'referenceImages',
        type: 'string',
        typeOptions: { rows: 3 },
        default: '',
        description: 'Comma or newline separated URLs. At least one image or video reference is required.',
        displayOptions: { show: { operation: GEN_OPS, endpoint: ['minimax-h3-reference-to-video'] } },
      },
      {
        displayName: 'Reference Video URLs',
        name: 'referenceVideos',
        type: 'string',
        typeOptions: { rows: 3 },
        default: '',
        description: 'Comma or newline separated URLs',
        displayOptions: { show: { operation: GEN_OPS, endpoint: ['minimax-h3-reference-to-video'] } },
      },
      {
        displayName: 'Reference Audio URLs',
        name: 'referenceAudios',
        type: 'string',
        typeOptions: { rows: 3 },
        default: '',
        description: 'Optional. Comma or newline separated URLs.',
        displayOptions: { show: { operation: GEN_OPS, endpoint: ['minimax-h3-reference-to-video'] } },
      },
      {
        displayName: 'Resolution',
        name: 'resolution',
        type: 'options',
        options: [{ name: '2K', value: '2k' }],
        default: '2k',
        displayOptions: { show: { operation: GEN_OPS } },
      },
      {
        displayName: 'Aspect Ratio',
        name: 'aspectRatio',
        type: 'options',
        options: ASPECT_RATIOS.map((ratio) => ({ name: ratio, value: ratio })),
        default: '16:9',
        displayOptions: { show: { operation: GEN_OPS, endpoint: withAspect } },
      },
      {
        displayName: 'Duration (seconds)',
        name: 'duration',
        type: 'number',
        typeOptions: { minValue: 5, maxValue: 15 },
        default: 5,
        description: 'Whole seconds, 5 to 15',
        displayOptions: { show: { operation: GEN_OPS } },
      },
      {
        displayName: 'Request ID',
        name: 'requestId',
        type: 'string',
        default: '',
        required: true,
        displayOptions: { show: { operation: ['getResult'] } },
      },
      {
        displayName: 'Options',
        name: 'options',
        type: 'collection',
        placeholder: 'Add Option',
        default: {},
        displayOptions: { show: { operation: ['submitAndPoll'] } },
        options: [
          { displayName: 'Max Wait Time (seconds)', name: 'maxWaitSeconds', type: 'number', default: 900 },
          { displayName: 'Poll Interval (seconds)', name: 'pollIntervalSeconds', type: 'number', default: 3 },
        ],
      },
    ],
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const credentials = await this.getCredentials('miniMaxH4Api');
    const apiKey = credentials.apiKey as string;
    const returnData: INodeExecutionData[] = [];

    for (let i = 0; i < items.length; i++) {
      const operation = this.getNodeParameter('operation', i) as string;
      try {
        let result: IDataObject;
        if (operation === 'getResult') {
          const requestId = String(this.getNodeParameter('requestId', i)).trim();
          if (!requestId) throw new NodeOperationError(this.getNode(), 'Request ID is required.', { itemIndex: i });
          result = (await getTaskResult(requestId, apiKey)) as IDataObject;
        } else {
          const endpoint = String(this.getNodeParameter('endpoint', i));
          const definition = ENDPOINTS.find((candidate) => candidate.value === endpoint);
          if (!definition) throw new NodeOperationError(this.getNode(), `Unknown endpoint: ${endpoint}`, { itemIndex: i });
          const payload = buildPayload(this, i, definition);
          const submission = await submitTask(endpoint, payload, apiKey);
          if (operation === 'submit') {
            result = { ...submission, endpoint } as IDataObject;
          } else {
            if (!submission.request_id) throw new Error('Muapi did not return a request_id for the submitted task.');
            const options = this.getNodeParameter('options', i, {}) as { maxWaitSeconds?: number; pollIntervalSeconds?: number };
            const completed = await pollForResult(submission.request_id, apiKey, {
              maxWaitMs: Math.max(1, options.maxWaitSeconds ?? 900) * 1000,
              pollIntervalMs: Math.max(0.1, options.pollIntervalSeconds ?? 3) * 1000,
            });
            result = { ...completed, endpoint } as IDataObject;
          }
        }
        returnData.push({ json: result, pairedItem: { item: i } });
      } catch (error) {
        if (this.continueOnFail()) {
          returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
        } else {
          throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
        }
      }
    }
    return [returnData];
  }
}
